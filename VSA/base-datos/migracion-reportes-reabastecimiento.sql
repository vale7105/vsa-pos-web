begin;

create or replace view public.sales_line_report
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

create or replace view public.replenishment_suggestions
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

grant select on public.sales_line_report, public.replenishment_suggestions to authenticated;
revoke all on public.sales_line_report, public.replenishment_suggestions from anon;

commit;
