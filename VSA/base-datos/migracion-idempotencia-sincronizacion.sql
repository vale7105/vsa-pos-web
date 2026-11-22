begin;

alter table public.offline_sync_events
    add column if not exists request_fingerprint text;

update public.offline_sync_events e
set request_fingerprint = s.idempotency_fingerprint
from public.sales s
where e.status = 'accepted'
  and e.sale_id = s.id
  and e.request_fingerprint is null;

do $$
begin
    if not exists (
        select 1
        from pg_constraint
        where conrelid = 'public.offline_sync_events'::regclass
          and conname = 'offline_sync_events_request_fingerprint_format'
    ) then
        alter table public.offline_sync_events
            add constraint offline_sync_events_request_fingerprint_format
            check (
                request_fingerprint is null
                or request_fingerprint ~ '^[0-9a-f]{32}$'
            );
    end if;
end;
$$;

create or replace function public.sync_offline_sale(
    p_client_idempotency_key uuid,
    p_payment_method public.payment_method,
    p_items jsonb,
    p_device_id text,
    p_client_created_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_sale_id uuid;
    v_existing public.offline_sync_events%rowtype;
    v_request_fingerprint text;
    v_error_message text;
begin
    if v_user_id is null or not public.is_active_user() then
        raise exception 'Active application user required' using errcode = '42501';
    end if;
    if p_client_idempotency_key is null then
        raise exception 'Idempotency key is required' using errcode = '22023';
    end if;

    select md5(
        p_payment_method::text || '|offline|' || coalesce(p_device_id, '') || '|' ||
        coalesce((
            select string_agg(q.product_id::text || ':' || q.quantity::text, '|' order by q.product_id)
            from (
                select x.product_id, sum(x.quantity) as quantity
                from jsonb_to_recordset(p_items) as x(product_id uuid, quantity numeric)
                group by x.product_id
            ) q
        ), '')
    )
    into v_request_fingerprint;

    perform pg_advisory_xact_lock(hashtextextended(p_client_idempotency_key::text, 0));
    select * into v_existing
    from public.offline_sync_events e
    where e.client_idempotency_key = p_client_idempotency_key;
    if found then
        if v_existing.user_id <> v_user_id then
            raise exception 'Idempotency key belongs to another user' using errcode = '42501';
        end if;
        if v_existing.request_fingerprint is not null
           and v_existing.request_fingerprint is distinct from v_request_fingerprint then
            raise exception 'Idempotency key was already used with a different offline request'
                using errcode = '22023';
        end if;
        return jsonb_build_object(
            'status', v_existing.status,
            'sale_id', v_existing.sale_id,
            'error_code', v_existing.error_code,
            'message', v_existing.error_message
        );
    end if;

    begin
        v_sale_id := public.create_sale(
            p_client_idempotency_key, p_payment_method, p_items, 'offline', p_device_id, p_client_created_at
        );
        insert into public.offline_sync_events (
            client_idempotency_key, user_id, device_id, request_fingerprint, status, sale_id
        )
        values (p_client_idempotency_key, v_user_id, p_device_id, v_request_fingerprint, 'accepted', v_sale_id);

        return jsonb_build_object('status', 'accepted', 'sale_id', v_sale_id);
    exception when sqlstate 'P0001' then
        get stacked diagnostics v_error_message = message_text;
        insert into public.offline_sync_events (
            client_idempotency_key, user_id, device_id, request_fingerprint, status, error_code, error_message
        )
        values (
            p_client_idempotency_key, v_user_id, p_device_id, v_request_fingerprint,
            'rejected', 'insufficient_stock', v_error_message
        );

        return jsonb_build_object(
            'status', 'rejected',
            'error_code', 'insufficient_stock',
            'message', v_error_message
        );
    end;
end;
$$;

commit;
