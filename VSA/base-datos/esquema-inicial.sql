begin;

create type public.app_role as enum ('admin', 'cashier','inge');
create type public.payment_method as enum ('cash', 'debit_card', 'credit_card', 'bank_transfer', 'other');
create type public.sale_status as enum ('completed', 'voided');
create type public.sale_source as enum ('online', 'offline');
create type public.lot_status as enum ('active', 'blocked', 'retired');
create type public.inventory_movement_type as enum ('receipt', 'sale', 'sale_void', 'adjustment_in', 'adjustment_out');
create type public.inventory_adjustment_reason as enum ('expiry', 'damage', 'count_difference', 'other');
create type public.purchase_order_status as enum ('draft', 'submitted', 'partially_received', 'received', 'cancelled');

create table public.app_users (
    id uuid primary key references auth.users(id) on delete restrict,
    full_name text not null check (length(btrim(full_name)) > 0),
    role public.app_role not null default 'cashier',
    is_active boolean not null default true,
    created_by uuid references public.app_users(id) on delete set null,
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp()
);

create table public.categories (
    id uuid primary key default gen_random_uuid(),
    name text not null unique check (length(btrim(name)) > 0),
    description text,
    is_active boolean not null default true,
    created_by uuid references public.app_users(id) on delete set null,
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp()
);

create table public.suppliers (
    id uuid primary key default gen_random_uuid(),
    name text not null check (length(btrim(name)) > 0),
    tax_id text,
    contact_name text,
    email text,
    phone text,
    address text,
    lead_time_days integer not null default 0 check (lead_time_days >= 0),
    notes text,
    is_active boolean not null default true,
    created_by uuid references public.app_users(id) on delete set null,
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp()
);

create table public.products (
    id uuid primary key default gen_random_uuid(),
    barcode text unique check (barcode is null or barcode ~ '^[0-9]{13}$'),
    name text not null check (length(btrim(name)) > 0),
    description text,
    image_path text,
    category_id uuid not null references public.categories(id) on delete restrict,
    sale_price numeric(12,2) not null check (sale_price >= 0),
    unit_of_measure text not null default 'unidad' check (length(btrim(unit_of_measure)) > 0),
    minimum_stock numeric(12,3) not null default 0 check (minimum_stock >= 0),
    reorder_point numeric(12,3) not null default 0 check (reorder_point >= 0),
    is_active boolean not null default true,
    created_by uuid references public.app_users(id) on delete set null,
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp(),
    constraint products_image_path_format check (
        image_path is null or (
            split_part(image_path, '/', 1) = 'products'
            and split_part(image_path, '/', 2) ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
            and split_part(image_path, '/', 3) <> ''
            and array_length(string_to_array(image_path, '/'), 1) = 3
        )
    )
);

create table public.supplier_products (
    supplier_id uuid not null references public.suppliers(id) on delete restrict,
    product_id uuid not null references public.products(id) on delete restrict,
    supplier_sku text,
    is_preferred boolean not null default false,
    created_at timestamptz not null default clock_timestamp(),
    primary key (supplier_id, product_id)
);

create table public.inventory_lots (
    id uuid primary key default gen_random_uuid(),
    product_id uuid not null references public.products(id) on delete restrict,
    supplier_id uuid not null references public.suppliers(id) on delete restrict,
    lot_code text not null check (length(btrim(lot_code)) > 0),
    expiration_date date not null,
    quantity_on_hand numeric(12,3) not null default 0 check (quantity_on_hand >= 0),
    status public.lot_status not null default 'active',
    received_at timestamptz not null default clock_timestamp(),
    created_by uuid references public.app_users(id) on delete set null,
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp(),
    unique (product_id, supplier_id, lot_code, expiration_date)
);

create table public.inventory_lot_costs (
    lot_id uuid primary key references public.inventory_lots(id) on delete restrict,
    unit_cost numeric(12,2) not null check (unit_cost >= 0),
    updated_by uuid references public.app_users(id) on delete set null,
    updated_at timestamptz not null default clock_timestamp()
);

create table public.goods_receipts (
    id uuid primary key default gen_random_uuid(),
    supplier_id uuid not null references public.suppliers(id) on delete restrict,
    supplier_reference text,
    notes text,
    received_by uuid not null references public.app_users(id) on delete restrict,
    received_at timestamptz not null default clock_timestamp(),
    created_at timestamptz not null default clock_timestamp()
);

create unique index goods_receipts_supplier_reference_uidx
    on public.goods_receipts (supplier_id, supplier_reference)
    where supplier_reference is not null;

create table public.goods_receipt_items (
    id uuid primary key default gen_random_uuid(),
    receipt_id uuid not null references public.goods_receipts(id) on delete restrict,
    lot_id uuid not null references public.inventory_lots(id) on delete restrict,
    quantity_received numeric(12,3) not null check (quantity_received > 0),
    created_at timestamptz not null default clock_timestamp(),
    unique (receipt_id, lot_id)
);

create table public.goods_receipt_item_costs (
    receipt_item_id uuid primary key references public.goods_receipt_items(id) on delete restrict,
    unit_cost numeric(12,2) not null check (unit_cost >= 0),
    total_cost numeric(14,2) not null check (total_cost >= 0)
);

create table public.sales (
    id uuid primary key default gen_random_uuid(),
    created_by uuid not null references public.app_users(id) on delete restrict,
    status public.sale_status not null default 'completed',
    payment_method public.payment_method not null,
    total_amount numeric(14,2) not null default 0 check (total_amount >= 0),
    source public.sale_source not null default 'online',
    client_idempotency_key uuid not null unique,
    idempotency_fingerprint text not null,
    device_id text check (device_id is null or length(device_id) <= 120),
    client_created_at timestamptz,
    created_at timestamptz not null default clock_timestamp(),
    void_reason text,
    voided_by uuid references public.app_users(id) on delete set null,
    voided_at timestamptz,
    check (
        (status = 'completed' and void_reason is null and voided_by is null and voided_at is null)
        or
        (status = 'voided' and length(btrim(coalesce(void_reason, ''))) > 0 and voided_by is not null and voided_at is not null)
    ),
    check (source <> 'offline' or device_id is not null)
);

create table public.sale_items (
    id uuid primary key default gen_random_uuid(),
    sale_id uuid not null references public.sales(id) on delete restrict,
    product_id uuid not null references public.products(id) on delete restrict,
    category_id uuid references public.categories(id) on delete set null,
    product_name_snapshot text not null,
    category_name_snapshot text not null,
    barcode_snapshot text,
    quantity numeric(12,3) not null check (quantity > 0),
    unit_price numeric(12,2) not null check (unit_price >= 0),
    line_total numeric(14,2) generated always as (round(quantity * unit_price, 2)) stored
);

create table public.sale_lot_allocations (
    id uuid primary key default gen_random_uuid(),
    sale_item_id uuid not null references public.sale_items(id) on delete restrict,
    lot_id uuid not null references public.inventory_lots(id) on delete restrict,
    quantity numeric(12,3) not null check (quantity > 0),
    created_at timestamptz not null default clock_timestamp()
);

create table public.inventory_movements (
    id uuid primary key default gen_random_uuid(),
    product_id uuid not null references public.products(id) on delete restrict,
    lot_id uuid not null references public.inventory_lots(id) on delete restrict,
    movement_type public.inventory_movement_type not null,
    quantity_delta numeric(12,3) not null check (quantity_delta <> 0),
    reference_type text,
    reference_id uuid,
    reason text,
    actor_id uuid references public.app_users(id) on delete set null,
    created_at timestamptz not null default clock_timestamp()
);

create table public.inventory_movement_costs (
    movement_id uuid primary key references public.inventory_movements(id) on delete restrict,
    unit_cost numeric(12,2) not null check (unit_cost >= 0),
    total_cost numeric(14,2) not null check (total_cost >= 0)
);

create table public.inventory_adjustments (
    id uuid primary key default gen_random_uuid(),
    movement_id uuid not null unique references public.inventory_movements(id) on delete restrict,
    lot_id uuid not null references public.inventory_lots(id) on delete restrict,
    quantity_delta numeric(12,3) not null check (quantity_delta <> 0),
    reason_code public.inventory_adjustment_reason not null,
    notes text not null check (length(btrim(notes)) > 0),
    recorded_by uuid not null references public.app_users(id) on delete restrict,
    created_at timestamptz not null default clock_timestamp()
);

create table public.purchase_orders (
    id uuid primary key default gen_random_uuid(),
    supplier_id uuid not null references public.suppliers(id) on delete restrict,
    status public.purchase_order_status not null default 'draft',
    expected_at date,
    notes text,
    created_by uuid not null references public.app_users(id) on delete restrict,
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp()
);

create table public.purchase_order_items (
    id uuid primary key default gen_random_uuid(),
    purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
    product_id uuid not null references public.products(id) on delete restrict,
    quantity_ordered numeric(12,3) not null check (quantity_ordered > 0),
    quantity_received numeric(12,3) not null default 0 check (quantity_received >= 0 and quantity_received <= quantity_ordered),
    created_at timestamptz not null default clock_timestamp(),
    unique (purchase_order_id, product_id)
);

create table public.purchase_order_item_costs (
    purchase_order_item_id uuid primary key references public.purchase_order_items(id) on delete restrict,
    unit_cost numeric(12,2) not null check (unit_cost >= 0)
);

create table public.product_abc_classifications (
    id uuid primary key default gen_random_uuid(),
    product_id uuid not null references public.products(id) on delete restrict,
    period_start date not null,
    period_end date not null,
    classification char(1) not null check (classification in ('A', 'B', 'C')),
    revenue numeric(14,2) not null default 0 check (revenue >= 0),
    computed_by uuid references public.app_users(id) on delete set null,
    computed_at timestamptz not null default clock_timestamp(),
    check (period_end >= period_start)
);

create table public.demand_forecasts (
    id uuid primary key default gen_random_uuid(),
    product_id uuid not null references public.products(id) on delete restrict,
    forecast_date date not null,
    generated_at timestamptz not null default clock_timestamp(),
    model_name text not null check (length(btrim(model_name)) > 0),
    predicted_quantity numeric(12,3) not null check (predicted_quantity >= 0),
    lower_bound numeric(12,3) check (lower_bound is null or lower_bound >= 0),
    upper_bound numeric(12,3) check (upper_bound is null or upper_bound >= predicted_quantity),
    created_at timestamptz not null default clock_timestamp()
);

create table public.offline_sync_events (
    id uuid primary key default gen_random_uuid(),
    client_idempotency_key uuid not null unique,
    user_id uuid not null references public.app_users(id) on delete restrict,
    device_id text not null check (length(btrim(device_id)) > 0 and length(device_id) <= 120),
    request_fingerprint text not null check (request_fingerprint ~ '^[0-9a-f]{32}$'),
    status text not null check (status in ('accepted', 'rejected')),
    sale_id uuid references public.sales(id) on delete restrict,
    error_code text,
    error_message text,
    attempted_at timestamptz not null default clock_timestamp(),
    check (
        (status = 'accepted' and sale_id is not null and error_code is null and error_message is null)
        or
        (status = 'rejected' and sale_id is null and error_code is not null and error_message is not null)
    )
);

create table public.audit_log (
    id bigint generated always as identity primary key,
    table_name text not null,
    record_id uuid not null,
    action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
    actor_id uuid references public.app_users(id) on delete set null,
    occurred_at timestamptz not null default clock_timestamp(),
    old_data jsonb,
    new_data jsonb
);

create index products_category_active_idx on public.products (category_id, name) where is_active;
create index products_name_search_idx on public.products using gin (to_tsvector('simple', name));
create index inventory_lots_product_fefo_idx on public.inventory_lots (product_id, expiration_date, received_at, id)
    where status = 'active' and quantity_on_hand > 0;
create index inventory_lots_expiration_idx on public.inventory_lots (expiration_date) where quantity_on_hand > 0;
create index sales_created_at_idx on public.sales (created_at desc);
create index sales_created_by_idx on public.sales (created_by, created_at desc);
create index sale_items_sale_idx on public.sale_items (sale_id);
create index sale_items_product_idx on public.sale_items (product_id);
create index sale_lot_allocations_item_idx on public.sale_lot_allocations (sale_item_id);
create index inventory_movements_product_created_idx on public.inventory_movements (product_id, created_at desc);
create index inventory_movements_lot_created_idx on public.inventory_movements (lot_id, created_at desc);
create index goods_receipts_supplier_date_idx on public.goods_receipts (supplier_id, received_at desc);
create index purchase_orders_supplier_status_idx on public.purchase_orders (supplier_id, status, created_at desc);
create index product_abc_period_idx on public.product_abc_classifications (period_start, period_end, classification);
create index demand_forecasts_product_date_idx on public.demand_forecasts (product_id, forecast_date, generated_at desc);
create index audit_log_table_record_idx on public.audit_log (table_name, record_id, occurred_at desc);
create index offline_sync_events_user_date_idx on public.offline_sync_events (user_id, attempted_at desc);

create function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.app_users u
        where u.id = auth.uid()
          and u.is_active
    );
$$;

create function public.has_app_role(p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.app_users u
        where u.id = auth.uid()
          and u.is_active
          and u.role = p_role
    );
$$;

create function public.business_date()
returns date
language sql
stable
set search_path = ''
as $$
    select (statement_timestamp() at time zone 'America/Bogota')::date;
$$;

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at := clock_timestamp();
    return new;
end;
$$;

create function public.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_old jsonb;
    v_new jsonb;
    v_record_id uuid;
begin
    if tg_op in ('UPDATE', 'DELETE') then
        v_old := to_jsonb(old);
        v_record_id := (v_old ->> 'id')::uuid;
    end if;
    if tg_op in ('INSERT', 'UPDATE') then
        v_new := to_jsonb(new);
        v_record_id := coalesce(v_record_id, (v_new ->> 'id')::uuid);
    end if;

    insert into public.audit_log (table_name, record_id, action, actor_id, old_data, new_data)
    values (tg_table_name, v_record_id, tg_op, auth.uid(), v_old, v_new);

    if tg_op = 'DELETE' then
        return old;
    end if;
    return new;
end;
$$;

create function public.reject_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    raise exception 'audit_log is append-only' using errcode = '42501';
end;
$$;

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_name text;
begin
    v_name := coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
        'Usuario'
    );

    insert into public.app_users (id, full_name, role)
    values (new.id, v_name, 'cashier')
    on conflict (id) do nothing;
    return new;
end;
$$;

create trigger auth_user_profile_created
    after insert on auth.users
    for each row execute function public.handle_new_auth_user();

create trigger app_users_updated_at before update on public.app_users
    for each row execute function public.set_updated_at();
create trigger categories_updated_at before update on public.categories
    for each row execute function public.set_updated_at();
create trigger suppliers_updated_at before update on public.suppliers
    for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products
    for each row execute function public.set_updated_at();
create trigger inventory_lots_updated_at before update on public.inventory_lots
    for each row execute function public.set_updated_at();
create trigger purchase_orders_updated_at before update on public.purchase_orders
    for each row execute function public.set_updated_at();

create trigger audit_app_users after insert or update or delete on public.app_users
    for each row execute function public.write_audit_log();
create trigger audit_categories after insert or update or delete on public.categories
    for each row execute function public.write_audit_log();
create trigger audit_suppliers after insert or update or delete on public.suppliers
    for each row execute function public.write_audit_log();
create trigger audit_products after insert or update or delete on public.products
    for each row execute function public.write_audit_log();
create trigger audit_inventory_lots after insert or update or delete on public.inventory_lots
    for each row execute function public.write_audit_log();
create trigger audit_goods_receipts after insert or update or delete on public.goods_receipts
    for each row execute function public.write_audit_log();
create trigger audit_sales after insert or update or delete on public.sales
    for each row execute function public.write_audit_log();
create trigger audit_inventory_movements after insert or update or delete on public.inventory_movements
    for each row execute function public.write_audit_log();
create trigger audit_inventory_adjustments after insert or update or delete on public.inventory_adjustments
    for each row execute function public.write_audit_log();
create trigger audit_purchase_orders after insert or update or delete on public.purchase_orders
    for each row execute function public.write_audit_log();

create trigger audit_log_immutable
    before update or delete on public.audit_log
    for each row execute function public.reject_audit_log_mutation();

insert into public.app_users (id, full_name, role)
select
    u.id,
    coalesce(
        nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
        nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
        'Usuario'
    ),
    'cashier'
from auth.users u
on conflict (id) do nothing;

alter table public.app_users enable row level security;
alter table public.categories enable row level security;
alter table public.suppliers enable row level security;
alter table public.products enable row level security;
alter table public.supplier_products enable row level security;
alter table public.inventory_lots enable row level security;
alter table public.inventory_lot_costs enable row level security;
alter table public.goods_receipts enable row level security;
alter table public.goods_receipt_items enable row level security;
alter table public.goods_receipt_item_costs enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_lot_allocations enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.inventory_movement_costs enable row level security;
alter table public.inventory_adjustments enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.purchase_order_item_costs enable row level security;
alter table public.product_abc_classifications enable row level security;
alter table public.demand_forecasts enable row level security;
alter table public.offline_sync_events enable row level security;
alter table public.audit_log enable row level security;

create policy app_users_admin_select on public.app_users
    for select to authenticated using (public.has_app_role('admin'));
create policy app_users_admin_update on public.app_users
    for update to authenticated using (public.has_app_role('admin'))
    with check (public.has_app_role('admin'));

create policy categories_active_read on public.categories
    for select to authenticated using (public.is_active_user());
create policy categories_admin_insert on public.categories
    for insert to authenticated with check (public.has_app_role('admin'));
create policy categories_admin_update on public.categories
    for update to authenticated using (public.has_app_role('admin'))
    with check (public.has_app_role('admin'));

create policy suppliers_admin_all on public.suppliers
    for all to authenticated using (public.has_app_role('admin'))
    with check (public.has_app_role('admin'));

create policy products_active_read on public.products
    for select to authenticated using (public.is_active_user());
create policy products_admin_insert on public.products
    for insert to authenticated with check (public.has_app_role('admin'));
create policy products_admin_update on public.products
    for update to authenticated using (public.has_app_role('admin'))
    with check (public.has_app_role('admin'));

create policy supplier_products_admin_all on public.supplier_products
    for all to authenticated using (public.has_app_role('admin'))
    with check (public.has_app_role('admin'));

create policy inventory_lots_active_read on public.inventory_lots
    for select to authenticated using (public.is_active_user());
create policy inventory_lot_costs_admin_read on public.inventory_lot_costs
    for select to authenticated using (public.has_app_role('admin'));
create policy goods_receipts_admin_read on public.goods_receipts
    for select to authenticated using (public.has_app_role('admin'));
create policy goods_receipt_items_admin_read on public.goods_receipt_items
    for select to authenticated using (public.has_app_role('admin'));
create policy goods_receipt_item_costs_admin_read on public.goods_receipt_item_costs
    for select to authenticated using (public.has_app_role('admin'));

create policy sales_admin_read on public.sales
    for select to authenticated using (public.has_app_role('admin'));
create policy sale_items_admin_read on public.sale_items
    for select to authenticated using (public.has_app_role('admin'));
create policy sale_lot_allocations_admin_read on public.sale_lot_allocations
    for select to authenticated using (public.has_app_role('admin'));

create policy inventory_movements_admin_read on public.inventory_movements
    for select to authenticated using (public.has_app_role('admin'));
create policy inventory_movement_costs_admin_read on public.inventory_movement_costs
    for select to authenticated using (public.has_app_role('admin'));
create policy inventory_adjustments_admin_read on public.inventory_adjustments
    for select to authenticated using (public.has_app_role('admin'));

create policy purchase_orders_admin_all on public.purchase_orders
    for all to authenticated using (public.has_app_role('admin'))
    with check (public.has_app_role('admin'));
create policy purchase_order_items_admin_all on public.purchase_order_items
    for all to authenticated using (public.has_app_role('admin'))
    with check (public.has_app_role('admin'));
create policy purchase_order_item_costs_admin_read on public.purchase_order_item_costs
    for all to authenticated using (public.has_app_role('admin'))
    with check (public.has_app_role('admin'));

create policy product_abc_admin_read on public.product_abc_classifications
    for select to authenticated using (public.has_app_role('admin'));
create policy demand_forecasts_admin_read on public.demand_forecasts
    for select to authenticated using (public.has_app_role('admin'));
create policy offline_sync_events_owner_read on public.offline_sync_events
    for select to authenticated using (
        public.has_app_role('admin') or user_id = (select auth.uid())
    );
create policy audit_log_admin_read on public.audit_log
    for select to authenticated using (public.has_app_role('admin'));

revoke all on table
    public.app_users, public.categories, public.suppliers, public.products, public.supplier_products,
    public.inventory_lots, public.inventory_lot_costs, public.goods_receipts, public.goods_receipt_items,
    public.goods_receipt_item_costs, public.sales, public.sale_items, public.sale_lot_allocations,
    public.inventory_movements, public.inventory_movement_costs, public.inventory_adjustments,
    public.purchase_orders, public.purchase_order_items, public.purchase_order_item_costs,
    public.product_abc_classifications, public.demand_forecasts, public.offline_sync_events, public.audit_log
from anon, authenticated;

grant usage on schema public to authenticated;
grant select, update on public.app_users to authenticated;
grant select, insert, update on public.categories to authenticated;
grant select, insert, update on public.suppliers to authenticated;
grant select, insert, update on public.products to authenticated;
grant select, insert, update on public.supplier_products to authenticated;
grant select on public.inventory_lots to authenticated;
grant select on public.inventory_lot_costs, public.goods_receipts, public.goods_receipt_items,
    public.goods_receipt_item_costs, public.sales, public.sale_items, public.sale_lot_allocations,
    public.inventory_movements, public.inventory_movement_costs, public.inventory_adjustments,
    public.product_abc_classifications, public.demand_forecasts,
    public.offline_sync_events, public.audit_log to authenticated;
grant select, insert, update on public.purchase_orders, public.purchase_order_items,
    public.purchase_order_item_costs to authenticated;
grant all privileges on all tables in schema public to service_role;

create view public.stock_by_product
with (security_invoker = true)
as
select
    p.id as product_id,
    p.name as product_name,
    p.barcode,
    p.category_id,
    coalesce(sum(l.quantity_on_hand), 0)::numeric(14,3) as recorded_quantity,
    coalesce(sum(l.quantity_on_hand) filter (
        where l.status = 'active' and l.expiration_date > public.business_date()
    ), 0)::numeric(14,3) as sellable_quantity,
    p.minimum_stock,
    p.reorder_point
from public.products p
left join public.inventory_lots l on l.product_id = p.id
where p.is_active
group by p.id, p.name, p.barcode, p.category_id, p.minimum_stock, p.reorder_point;

create view public.expiry_alerts
with (security_invoker = true)
as
select
    l.id as lot_id,
    l.product_id,
    p.name as product_name,
    l.lot_code,
    l.expiration_date,
    l.quantity_on_hand,
    (l.expiration_date - public.business_date()) as days_until_expiry,
    case
    when l.expiration_date <= public.business_date() then 'expired'
    when l.expiration_date <= public.business_date() + 7 then '7_days'
    when l.expiration_date <= public.business_date() + 15 then '15_days'
        else '30_days'
    end as alert_level
from public.inventory_lots l
join public.products p on p.id = l.product_id
where l.quantity_on_hand > 0
  and l.expiration_date <= public.business_date() + 30
  and public.has_app_role('admin');

create view public.reorder_alerts
with (security_invoker = true)
as
select product_id, product_name, barcode, recorded_quantity, sellable_quantity, minimum_stock, reorder_point
from public.stock_by_product
where reorder_point > 0
  and sellable_quantity <= reorder_point
  and public.has_app_role('admin');

create view public.sales_summary
with (security_invoker = true)
as
select
    (date_trunc('day', s.created_at at time zone 'America/Bogota'))::date as sale_date,
    s.payment_method,
    count(*) as sale_count,
    sum(s.total_amount)::numeric(14,2) as total_amount
from public.sales s
where s.status = 'completed'
  and public.has_app_role('admin')
group by (date_trunc('day', s.created_at at time zone 'America/Bogota'))::date, s.payment_method;

create view public.inventory_loss_report
with (security_invoker = true)
as
select
    m.id as movement_id,
    m.created_at,
    m.product_id,
    p.name as product_name,
    m.lot_id,
    l.lot_code,
    m.movement_type,
    m.quantity_delta,
    m.reason,
    c.unit_cost,
    c.total_cost,
    a.reason_code
from public.inventory_movements m
join public.products p on p.id = m.product_id
join public.inventory_lots l on l.id = m.lot_id
left join public.inventory_adjustments a on a.movement_id = m.id
left join public.inventory_movement_costs c on c.movement_id = m.id
where m.movement_type = 'adjustment_out'
  and public.has_app_role('admin');

create view public.sales_line_report
with (security_invoker = true)
as
select
    s.id as sale_id,
    s.created_at,
    s.payment_method,
    si.product_id,
    si.category_id,
    si.product_name_snapshot as product_name,
    si.category_name_snapshot as category_name,
    si.quantity,
    si.unit_price,
    si.line_total
from public.sales s
join public.sale_items si on si.sale_id = s.id
where s.status = 'completed'
  and public.has_app_role('admin');

create view public.replenishment_suggestions
with (security_invoker = true)
as
with candidates as (
    select
        r.product_id,
        r.product_name,
        r.barcode,
        r.sellable_quantity,
        r.minimum_stock,
        r.reorder_point,
        supplier.supplier_id,
        supplier.supplier_name,
        coalesce(supplier.lead_time_days, 0)::integer as lead_time_days
    from public.reorder_alerts r
    left join lateral (
        select
            s.id as supplier_id,
            s.name as supplier_name,
            s.lead_time_days
        from public.supplier_products sp
        join public.suppliers s on s.id = sp.supplier_id
        where sp.product_id = r.product_id
          and s.is_active
        order by sp.is_preferred desc, s.lead_time_days, s.id
        limit 1
    ) supplier on true
    where public.has_app_role('admin')
),
forecast_demand as (
    select
        latest.product_id,
        sum(latest.predicted_quantity)::numeric(14,3) as predicted_demand,
        count(*)::integer as forecast_days
    from (
        select distinct on (f.product_id, f.forecast_date)
            f.product_id,
            f.forecast_date,
            f.generated_at,
            f.id,
            f.predicted_quantity
        from public.demand_forecasts f
        join candidates c on c.product_id = f.product_id
        where f.forecast_date > public.business_date()
          and f.forecast_date <= public.business_date() + least(c.lead_time_days, 90)
        order by f.product_id, f.forecast_date, f.generated_at desc, f.id desc
    ) latest
    group by latest.product_id
),
historical_demand as (
    select
        si.product_id,
        (sum(si.quantity) / 90.0)::numeric(14,6) as average_daily_quantity
    from public.sale_items si
    join public.sales s on s.id = si.sale_id
    join candidates c on c.product_id = si.product_id
    where s.status = 'completed'
      and s.created_at >= ((public.business_date() - 90)::timestamp at time zone 'America/Bogota')
      and s.created_at < (public.business_date()::timestamp at time zone 'America/Bogota')
    group by si.product_id
),
calculated as (
    select
        c.*,
        coalesce(f.predicted_demand, 0)::numeric(14,3) as forecast_demand,
        coalesce(f.forecast_days, 0) as forecast_days,
        coalesce(h.average_daily_quantity, 0)::numeric(14,6) as average_daily_quantity,
        (
            coalesce(f.predicted_demand, 0)
            + coalesce(h.average_daily_quantity, 0)
                * greatest(c.lead_time_days - coalesce(f.forecast_days, 0), 0)
        )::numeric(14,3) as demand_during_lead_time
    from candidates c
    left join forecast_demand f on f.product_id = c.product_id
    left join historical_demand h on h.product_id = c.product_id
)
select
    product_id,
    product_name,
    barcode,
    supplier_id,
    supplier_name,
    lead_time_days,
    sellable_quantity,
    minimum_stock,
    reorder_point,
    demand_during_lead_time,
    greatest(
        0::numeric,
        ceil((minimum_stock + demand_during_lead_time - sellable_quantity) * 1000) / 1000
    )::numeric(14,3) as suggested_quantity,
    case
        when forecast_days > 0 and lead_time_days > forecast_days and average_daily_quantity > 0
            then 'forecast_and_history'
        when forecast_days > 0 then 'forecast'
        when average_daily_quantity > 0 then 'history'
        else 'minimum_stock'
    end as demand_source
from calculated;

grant select on public.stock_by_product, public.expiry_alerts, public.reorder_alerts,
    public.sales_summary, public.inventory_loss_report, public.sales_line_report,
    public.replenishment_suggestions to authenticated;
revoke all on table public.stock_by_product, public.expiry_alerts, public.reorder_alerts,
    public.sales_summary, public.inventory_loss_report, public.sales_line_report,
    public.replenishment_suggestions from anon;
grant all privileges on all tables in schema public to service_role;

create function public.create_sale(
    p_client_idempotency_key uuid,
    p_payment_method public.payment_method,
    p_items jsonb,
    p_source public.sale_source default 'online',
    p_device_id text default null,
    p_client_created_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_existing_id uuid;
    v_existing_user uuid;
    v_existing_fingerprint text;
    v_fingerprint text;
    v_sale_id uuid;
    v_sale_item_id uuid;
    v_item record;
    v_product record;
    v_lot record;
    v_remaining numeric(12,3);
    v_take numeric(12,3);
    v_total numeric(14,2) := 0;
begin
    if v_user_id is null or not public.is_active_user() then
        raise exception 'Active application user required' using errcode = '42501';
    end if;
    if p_client_idempotency_key is null or p_payment_method is null then
        raise exception 'Idempotency key and payment method are required' using errcode = '22023';
    end if;
    if p_source is null or (p_source = 'offline' and coalesce(length(btrim(p_device_id)), 0) = 0) then
        raise exception 'A device ID is required for offline sales' using errcode = '22023';
    end if;
    if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
        raise exception 'At least one sale item is required' using errcode = '22023';
    end if;
    if exists (
        select 1
        from jsonb_to_recordset(p_items) as x(product_id uuid, quantity numeric)
        where x.product_id is null or x.quantity is null or x.quantity <= 0 or x.quantity <> round(x.quantity, 3)
    ) then
        raise exception 'Sale quantities must be positive and have at most three decimal places' using errcode = '22023';
    end if;

    select md5(
        p_payment_method::text || '|' || p_source::text || '|' || coalesce(p_device_id, '') || '|' ||
        coalesce((
            select string_agg(q.product_id::text || ':' || q.quantity::text, '|' order by q.product_id)
            from (
                select x.product_id, sum(x.quantity) as quantity
                from jsonb_to_recordset(p_items) as x(product_id uuid, quantity numeric)
                group by x.product_id
            ) q
        ), '')
    )
    into v_fingerprint;

    perform pg_advisory_xact_lock(hashtextextended(p_client_idempotency_key::text, 0));
    select s.id, s.created_by, s.idempotency_fingerprint
    into v_existing_id, v_existing_user, v_existing_fingerprint
    from public.sales s
    where s.client_idempotency_key = p_client_idempotency_key;

    if found then
        if v_existing_user <> v_user_id or v_existing_fingerprint <> v_fingerprint then
            raise exception 'Idempotency key was already used with a different request' using errcode = '22023';
        end if;
        return v_existing_id;
    end if;

    insert into public.sales (
        created_by, payment_method, source, client_idempotency_key,
        idempotency_fingerprint, device_id, client_created_at
    )
    values (
        v_user_id, p_payment_method, p_source, p_client_idempotency_key,
        v_fingerprint, p_device_id, p_client_created_at
    )
    returning id into v_sale_id;

    for v_item in
        select x.product_id, sum(x.quantity)::numeric(12,3) as quantity
        from jsonb_to_recordset(p_items) as x(product_id uuid, quantity numeric)
        group by x.product_id
        order by x.product_id
    loop
        select p.id, p.name, p.barcode, p.category_id, c.name as category_name, p.sale_price
        into v_product
        from public.products p
        join public.categories c on c.id = p.category_id
        where p.id = v_item.product_id and p.is_active
        for share of p;

        if not found then
            raise exception 'Product % does not exist or is inactive', v_item.product_id using errcode = '22023';
        end if;

        insert into public.sale_items (
            sale_id, product_id, category_id, product_name_snapshot,
            category_name_snapshot, barcode_snapshot, quantity, unit_price
        )
        values (
            v_sale_id, v_product.id, v_product.category_id, v_product.name,
            v_product.category_name, v_product.barcode, v_item.quantity, v_product.sale_price
        )
        returning id into v_sale_item_id;

        v_remaining := v_item.quantity;
        for v_lot in
            select l.id, l.quantity_on_hand
            from public.inventory_lots l
            where l.product_id = v_product.id
              and l.status = 'active'
              and l.expiration_date > public.business_date()
              and l.quantity_on_hand > 0
            order by l.expiration_date, l.received_at, l.id
            for update
        loop
            exit when v_remaining <= 0;
            v_take := least(v_remaining, v_lot.quantity_on_hand);

            update public.inventory_lots
            set quantity_on_hand = quantity_on_hand - v_take
            where id = v_lot.id;

            insert into public.sale_lot_allocations (sale_item_id, lot_id, quantity)
            values (v_sale_item_id, v_lot.id, v_take);

            insert into public.inventory_movements (
                product_id, lot_id, movement_type, quantity_delta,
                reference_type, reference_id, actor_id
            )
            values (
                v_product.id, v_lot.id, 'sale', -v_take,
                'sale', v_sale_id, v_user_id
            );
            v_remaining := v_remaining - v_take;
        end loop;

        if v_remaining > 0 then
            raise exception 'Insufficient unexpired stock for product %; unavailable quantity: %',
                v_product.id, v_remaining using errcode = 'P0001';
        end if;
        v_total := v_total + round(v_item.quantity * v_product.sale_price, 2);
    end loop;

    update public.sales set total_amount = v_total where id = v_sale_id;
    return v_sale_id;
end;
$$;

create function public.sync_offline_sale(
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

create function public.get_sale_receipt(p_sale_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_sale public.sales%rowtype;
begin
    if auth.uid() is null or not public.is_active_user() then
        raise exception 'Active application user required' using errcode = '42501';
    end if;

    select * into v_sale from public.sales where id = p_sale_id;
    if not found or (v_sale.created_by <> auth.uid() and not public.has_app_role('admin')) then
        raise exception 'Sale not found or access denied' using errcode = '42501';
    end if;

    return jsonb_build_object(
        'id', v_sale.id,
        'status', v_sale.status,
        'payment_method', v_sale.payment_method,
        'total_amount', v_sale.total_amount,
        'created_at', v_sale.created_at,
        'void_reason', v_sale.void_reason,
        'items', coalesce((
            select jsonb_agg(jsonb_build_object(
                'product_name', si.product_name_snapshot,
                'quantity', si.quantity,
                'unit_price', si.unit_price,
                'line_total', si.line_total
            ) order by si.id)
            from public.sale_items si
            where si.sale_id = v_sale.id
        ), '[]'::jsonb)
    );
end;
$$;

create function public.void_sale(p_sale_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_status public.sale_status;
    v_allocation record;
begin
    if v_user_id is null or not public.has_app_role('admin') then
        raise exception 'Administrator role required' using errcode = '42501';
    end if;
    if p_reason is null or length(btrim(p_reason)) = 0 then
        raise exception 'A reason is required to void a sale' using errcode = '22023';
    end if;

    select s.status into v_status from public.sales s where s.id = p_sale_id for update;
    if not found then
        raise exception 'Sale not found' using errcode = '22023';
    end if;
    if v_status <> 'completed' then
        raise exception 'Only completed sales can be voided' using errcode = '22023';
    end if;

    for v_allocation in
        select a.lot_id, i.product_id, sum(a.quantity)::numeric(12,3) as quantity
        from public.sale_items i
        join public.sale_lot_allocations a on a.sale_item_id = i.id
        where i.sale_id = p_sale_id
        group by a.lot_id, i.product_id
        order by a.lot_id
    loop
        update public.inventory_lots
        set quantity_on_hand = quantity_on_hand + v_allocation.quantity
        where id = v_allocation.lot_id;

        insert into public.inventory_movements (
            product_id, lot_id, movement_type, quantity_delta,
            reference_type, reference_id, reason, actor_id
        )
        values (
            v_allocation.product_id, v_allocation.lot_id, 'sale_void', v_allocation.quantity,
            'sale', p_sale_id, btrim(p_reason), v_user_id
        );
    end loop;

    update public.sales
    set status = 'voided', void_reason = btrim(p_reason), voided_by = v_user_id, voided_at = clock_timestamp()
    where id = p_sale_id;
end;
$$;

create function public.receive_goods(
    p_supplier_id uuid,
    p_supplier_reference text,
    p_notes text,
    p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_receipt_id uuid;
    v_item record;
    v_lot_id uuid;
    v_old_quantity numeric(12,3);
    v_old_cost numeric(12,2);
    v_new_quantity numeric(12,3);
    v_average_cost numeric(12,2);
    v_receipt_item_id uuid;
    v_movement_id uuid;
begin
    if v_user_id is null or not public.has_app_role('admin') then
        raise exception 'Administrator role required' using errcode = '42501';
    end if;
    if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
        raise exception 'At least one received item is required' using errcode = '22023';
    end if;
    if not exists (select 1 from public.suppliers where id = p_supplier_id and is_active) then
        raise exception 'Active supplier not found' using errcode = '22023';
    end if;
    if exists (
        select 1
        from jsonb_to_recordset(p_items) as x(
            product_id uuid, lot_code text, expiration_date date, quantity numeric, unit_cost numeric
        )
        where x.product_id is null
           or x.lot_code is null
           or length(btrim(x.lot_code)) = 0
           or x.expiration_date is null
           or x.expiration_date <= public.business_date()
           or x.quantity is null
           or x.quantity <= 0
           or x.quantity <> round(x.quantity, 3)
           or x.unit_cost is null
           or x.unit_cost < 0
    ) then
        raise exception 'Receipt items require valid product, lot, future expiration, quantity and cost' using errcode = '22023';
    end if;

    insert into public.goods_receipts (supplier_id, supplier_reference, notes, received_by)
    values (p_supplier_id, nullif(btrim(p_supplier_reference), ''), p_notes, v_user_id)
    returning id into v_receipt_id;

    for v_item in
        select x.product_id, btrim(x.lot_code) as lot_code, x.expiration_date,
               x.quantity::numeric(12,3) as quantity, x.unit_cost::numeric(12,2) as unit_cost
        from jsonb_to_recordset(p_items) as x(
            product_id uuid, lot_code text, expiration_date date, quantity numeric, unit_cost numeric
        )
        order by x.product_id, x.expiration_date, x.lot_code
    loop
        perform 1
        from public.products p
        where p.id = v_item.product_id and p.is_active
        for share;
        if not found then
            raise exception 'Product % does not exist or is inactive', v_item.product_id using errcode = '22023';
        end if;

        select l.id, l.quantity_on_hand
        into v_lot_id, v_old_quantity
        from public.inventory_lots l
        where l.product_id = v_item.product_id
          and l.supplier_id = p_supplier_id
          and l.lot_code = v_item.lot_code
          and l.expiration_date = v_item.expiration_date
        for update;

        if found then
            v_new_quantity := v_old_quantity + v_item.quantity;
            update public.inventory_lots
            set quantity_on_hand = v_new_quantity, status = 'active'
            where id = v_lot_id;
            select c.unit_cost into v_old_cost
            from public.inventory_lot_costs c where c.lot_id = v_lot_id;
            if not found then
                v_old_cost := v_item.unit_cost;
            end if;
        else
            v_old_quantity := 0;
            v_new_quantity := v_item.quantity;
            v_old_cost := v_item.unit_cost;
            insert into public.inventory_lots (
                product_id, supplier_id, lot_code, expiration_date, quantity_on_hand, created_by
            )
            values (
                v_item.product_id, p_supplier_id, v_item.lot_code,
                v_item.expiration_date, v_new_quantity, v_user_id
            )
            returning id into v_lot_id;
        end if;

        v_average_cost := round(
            ((v_old_quantity * v_old_cost) + (v_item.quantity * v_item.unit_cost)) / v_new_quantity,
            2
        );
        insert into public.inventory_lot_costs (lot_id, unit_cost, updated_by)
        values (v_lot_id, v_average_cost, v_user_id)
        on conflict (lot_id) do update
        set unit_cost = excluded.unit_cost, updated_by = excluded.updated_by, updated_at = clock_timestamp();

        insert into public.supplier_products (supplier_id, product_id)
        values (p_supplier_id, v_item.product_id)
        on conflict (supplier_id, product_id) do nothing;

        insert into public.goods_receipt_items (receipt_id, lot_id, quantity_received)
        values (v_receipt_id, v_lot_id, v_item.quantity)
        returning id into v_receipt_item_id;
        insert into public.goods_receipt_item_costs (receipt_item_id, unit_cost, total_cost)
        values (v_receipt_item_id, v_item.unit_cost, round(v_item.quantity * v_item.unit_cost, 2));

        insert into public.inventory_movements (
            product_id, lot_id, movement_type, quantity_delta,
            reference_type, reference_id, actor_id
        )
        values (
            v_item.product_id, v_lot_id, 'receipt', v_item.quantity,
            'goods_receipt', v_receipt_id, v_user_id
        )
        returning id into v_movement_id;
        insert into public.inventory_movement_costs (movement_id, unit_cost, total_cost)
        values (v_movement_id, v_item.unit_cost, round(v_item.quantity * v_item.unit_cost, 2));
    end loop;

    return v_receipt_id;
end;
$$;

create function public.adjust_inventory(
    p_lot_id uuid,
    p_quantity_delta numeric,
    p_reason_code public.inventory_adjustment_reason,
    p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_product_id uuid;
    v_on_hand numeric(12,3);
    v_new_quantity numeric(12,3);
    v_unit_cost numeric(12,2);
    v_movement_id uuid;
begin
    if v_user_id is null or not public.has_app_role('admin') then
        raise exception 'Administrator role required' using errcode = '42501';
    end if;
    if p_quantity_delta is null or p_quantity_delta = 0 or p_quantity_delta <> round(p_quantity_delta, 3) then
        raise exception 'Adjustment quantity must be non-zero with at most three decimal places' using errcode = '22023';
    end if;
    if p_reason_code is null or p_notes is null or length(btrim(p_notes)) = 0 then
        raise exception 'Adjustment reason and notes are required' using errcode = '22023';
    end if;

    select l.product_id, l.quantity_on_hand
    into v_product_id, v_on_hand
    from public.inventory_lots l
    where l.id = p_lot_id
    for update;
    if not found then
        raise exception 'Inventory lot not found' using errcode = '22023';
    end if;

    v_new_quantity := v_on_hand + p_quantity_delta;
    if v_new_quantity < 0 then
        raise exception 'Adjustment would make stock negative' using errcode = '22023';
    end if;
    update public.inventory_lots set quantity_on_hand = v_new_quantity where id = p_lot_id;

    insert into public.inventory_movements (
        product_id, lot_id, movement_type, quantity_delta, reference_type, reason, actor_id
    )
    values (
        v_product_id, p_lot_id,
        case when p_quantity_delta > 0 then 'adjustment_in'::public.inventory_movement_type
             else 'adjustment_out'::public.inventory_movement_type end,
        p_quantity_delta, 'inventory_adjustment', btrim(p_notes), v_user_id
    )
    returning id into v_movement_id;

    insert into public.inventory_adjustments (
        movement_id, lot_id, quantity_delta, reason_code, notes, recorded_by
    )
    values (v_movement_id, p_lot_id, p_quantity_delta, p_reason_code, btrim(p_notes), v_user_id);

    select c.unit_cost into v_unit_cost
    from public.inventory_lot_costs c where c.lot_id = p_lot_id;
    if found then
        insert into public.inventory_movement_costs (movement_id, unit_cost, total_cost)
        values (v_movement_id, v_unit_cost, round(abs(p_quantity_delta) * v_unit_cost, 2));
    end if;

    return v_movement_id;
end;
$$;

create function public.calculate_abc_classification(
    p_period_start date,
    p_period_end date,
    p_a_cutoff numeric default 0.80,
    p_b_cutoff numeric default 0.95
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_rows integer;
begin
    if v_user_id is null or not public.has_app_role('admin') then
        raise exception 'Administrator role required' using errcode = '42501';
    end if;
    if p_period_start is null or p_period_end is null or p_period_end < p_period_start
       or p_a_cutoff <= 0 or p_b_cutoff <= p_a_cutoff or p_b_cutoff > 1 then
        raise exception 'Invalid period or ABC cumulative revenue cutoffs' using errcode = '22023';
    end if;

    with revenue_by_product as (
        select p.id as product_id, coalesce(sum(si.line_total), 0)::numeric(14,2) as revenue
        from public.products p
        left join public.sales s on s.status = 'completed'
            and s.created_at >= (p_period_start::timestamp at time zone 'America/Bogota')
            and s.created_at < ((p_period_end + 1)::timestamp at time zone 'America/Bogota')
        left join public.sale_items si on si.sale_id = s.id and si.product_id = p.id
        where p.is_active
        group by p.id
    ),
    ranked as (
        select
            r.product_id,
            r.revenue,
            sum(r.revenue) over (order by r.revenue desc, r.product_id) as cumulative_revenue,
            sum(r.revenue) over () as total_revenue
        from revenue_by_product r
    )
    insert into public.product_abc_classifications (
        product_id, period_start, period_end, classification, revenue, computed_by
    )
    select
        r.product_id,
        p_period_start,
        p_period_end,
        case
            when r.total_revenue = 0 then 'C'
            when r.cumulative_revenue - r.revenue < r.total_revenue * p_a_cutoff then 'A'
            when r.cumulative_revenue - r.revenue < r.total_revenue * p_b_cutoff then 'B'
            else 'C'
        end,
        r.revenue,
        v_user_id
    from ranked r;

    get diagnostics v_rows = row_count;
    return v_rows;
end;
$$;

create function public.save_demand_forecasts(p_forecasts jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_rows integer;
begin
    if v_user_id is null or not public.has_app_role('admin') then
        raise exception 'Administrator role required' using errcode = '42501';
    end if;
    if p_forecasts is null
       or jsonb_typeof(p_forecasts) <> 'array'
       or jsonb_array_length(p_forecasts) < 1
       or jsonb_array_length(p_forecasts) > 90 then
        raise exception 'Forecast batch must contain between 1 and 90 points' using errcode = '22023';
    end if;
    if exists (
        select 1
        from jsonb_to_recordset(p_forecasts) as f(
            product_id uuid,
            forecast_date date,
            model_name text,
            predicted_quantity numeric,
            lower_bound numeric,
            upper_bound numeric
        )
        where f.product_id is null
           or f.forecast_date is null
           or f.forecast_date < public.business_date()
           or f.model_name is null
           or length(btrim(f.model_name)) = 0
           or f.predicted_quantity is null
           or f.predicted_quantity < 0
           or f.lower_bound is null
           or f.lower_bound < 0
           or f.upper_bound is null
           or f.upper_bound < f.predicted_quantity
    ) then
        raise exception 'Forecast points contain invalid fields' using errcode = '22023';
    end if;

    insert into public.demand_forecasts (
        product_id, forecast_date, model_name, predicted_quantity, lower_bound, upper_bound
    )
    select
        f.product_id, f.forecast_date, f.model_name,
        round(f.predicted_quantity, 3),
        round(f.lower_bound, 3),
        round(f.upper_bound, 3)
    from jsonb_to_recordset(p_forecasts) as f(
        product_id uuid,
        forecast_date date,
        model_name text,
        predicted_quantity numeric,
        lower_bound numeric,
        upper_bound numeric
    );

    get diagnostics v_rows = row_count;
    return v_rows;
end;
$$;

revoke all on function public.is_active_user() from public, anon;
revoke all on function public.has_app_role(public.app_role) from public, anon;
revoke all on function public.business_date() from public, anon;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.write_audit_log() from public, anon, authenticated;
revoke all on function public.reject_audit_log_mutation() from public, anon, authenticated;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.create_sale(uuid, public.payment_method, jsonb, public.sale_source, text, timestamptz) from public, anon;
revoke all on function public.sync_offline_sale(uuid, public.payment_method, jsonb, text, timestamptz) from public, anon;
revoke all on function public.get_sale_receipt(uuid) from public, anon;
revoke all on function public.void_sale(uuid, text) from public, anon;
revoke all on function public.receive_goods(uuid, text, text, jsonb) from public, anon;
revoke all on function public.adjust_inventory(uuid, numeric, public.inventory_adjustment_reason, text) from public, anon;
revoke all on function public.calculate_abc_classification(date, date, numeric, numeric) from public, anon;
revoke all on function public.save_demand_forecasts(jsonb) from public, anon;

grant execute on function public.is_active_user() to authenticated, service_role;
grant execute on function public.has_app_role(public.app_role) to authenticated, service_role;
grant execute on function public.business_date() to authenticated, service_role;
grant execute on function public.create_sale(uuid, public.payment_method, jsonb, public.sale_source, text, timestamptz) to authenticated, service_role;
grant execute on function public.sync_offline_sale(uuid, public.payment_method, jsonb, text, timestamptz) to authenticated, service_role;
grant execute on function public.get_sale_receipt(uuid) to authenticated, service_role;
grant execute on function public.void_sale(uuid, text) to authenticated, service_role;
grant execute on function public.receive_goods(uuid, text, text, jsonb) to authenticated, service_role;
grant execute on function public.adjust_inventory(uuid, numeric, public.inventory_adjustment_reason, text) to authenticated, service_role;
grant execute on function public.calculate_abc_classification(date, date, numeric, numeric) to authenticated, service_role;
grant execute on function public.save_demand_forecasts(jsonb) to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'product-images',
    'product-images',
    false,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy product_images_read_active on storage.objects
    for select to authenticated
    using (
        bucket_id = 'product-images'
        and public.is_active_user()
        and (storage.foldername(name))[1] = 'products'
    );

create policy product_images_admin_insert on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'product-images'
        and public.has_app_role('admin')
        and (storage.foldername(name))[1] = 'products'
        and array_length(storage.foldername(name), 1) = 2
        and exists (
            select 1 from public.products p
            where p.id::text = (storage.foldername(name))[2]
        )
    );

create policy product_images_admin_update on storage.objects
    for update to authenticated
    using (
        bucket_id = 'product-images'
        and public.has_app_role('admin')
        and (storage.foldername(name))[1] = 'products'
        and array_length(storage.foldername(name), 1) = 2
        and exists (
            select 1 from public.products p
            where p.id::text = (storage.foldername(name))[2]
        )
    )
    with check (
        bucket_id = 'product-images'
        and public.has_app_role('admin')
        and (storage.foldername(name))[1] = 'products'
        and array_length(storage.foldername(name), 1) = 2
        and exists (
            select 1 from public.products p
            where p.id::text = (storage.foldername(name))[2]
        )
    );

create policy product_images_admin_delete on storage.objects
    for delete to authenticated
    using (
        bucket_id = 'product-images'
        and public.has_app_role('admin')
        and (storage.foldername(name))[1] = 'products'
        and array_length(storage.foldername(name), 1) = 2
        and exists (
            select 1 from public.products p
            where p.id::text = (storage.foldername(name))[2]
        )
    );

commit;
