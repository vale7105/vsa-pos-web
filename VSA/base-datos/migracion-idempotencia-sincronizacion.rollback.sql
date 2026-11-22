begin;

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
    v_error_message text;
begin
    if v_user_id is null or not public.is_active_user() then
        raise exception 'Active application user required' using errcode = '42501';
    end if;
    if p_client_idempotency_key is null then
        raise exception 'Idempotency key is required' using errcode = '22023';
    end if;

    perform pg_advisory_xact_lock(hashtextextended(p_client_idempotency_key::text, 0));
    select * into v_existing
    from public.offline_sync_events e
    where e.client_idempotency_key = p_client_idempotency_key;
    if found then
        if v_existing.user_id <> v_user_id then
            raise exception 'Idempotency key belongs to another user' using errcode = '42501';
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
            client_idempotency_key, user_id, device_id, status, sale_id
        )
        values (p_client_idempotency_key, v_user_id, p_device_id, 'accepted', v_sale_id);

        return jsonb_build_object('status', 'accepted', 'sale_id', v_sale_id);
    exception when sqlstate 'P0001' then
        get stacked diagnostics v_error_message = message_text;
        insert into public.offline_sync_events (
            client_idempotency_key, user_id, device_id, status, error_code, error_message
        )
        values (p_client_idempotency_key, v_user_id, p_device_id, 'rejected', 'insufficient_stock', v_error_message);

        return jsonb_build_object(
            'status', 'rejected',
            'error_code', 'insufficient_stock',
            'message', v_error_message
        );
    end;
end;
$$;

alter table public.offline_sync_events
    drop constraint if exists offline_sync_events_request_fingerprint_format,
    drop column if exists request_fingerprint;

commit;
