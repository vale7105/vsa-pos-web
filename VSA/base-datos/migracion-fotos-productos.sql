begin;

alter table public.products
    add column image_path text,
    add constraint products_image_path_format check (
        image_path is null or (
            split_part(image_path, '/', 1) = 'products'
            and split_part(image_path, '/', 2) ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
            and split_part(image_path, '/', 3) <> ''
            and array_length(string_to_array(image_path, '/'), 1) = 3
        )
    );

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
