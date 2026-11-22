begin;

create or replace function public.save_demand_forecasts(p_forecasts jsonb)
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

revoke all on function public.save_demand_forecasts(jsonb) from public, anon;
grant execute on function public.save_demand_forecasts(jsonb) to authenticated, service_role;

commit;
