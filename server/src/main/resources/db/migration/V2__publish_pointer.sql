-- ADR-001. One public snapshot pointer. Batch stages land before this row moves.
-- Generations keep a failed or corrected run from overwriting the published one (ADR-006).

create table published_pointer (
    id smallint primary key,
    as_of_date date not null,
    snapshot_version integer not null,
    published_at timestamptz not null,
    constraint published_pointer_singleton check (id = 1),
    constraint published_pointer_version_positive check (snapshot_version > 0)
);

create table snapshot_generations (
    as_of_date date not null,
    snapshot_version integer not null,
    status text not null,
    corrected boolean not null default false,
    created_at timestamptz not null,
    primary key (as_of_date, snapshot_version),
    constraint snapshot_generations_status check (status in ('building', 'published', 'abandoned')),
    constraint snapshot_generations_version_positive check (snapshot_version > 0)
);

create table batch_step_results (
    as_of_date date not null,
    snapshot_version integer not null,
    step text not null,
    status text not null,
    attempts integer not null,
    failure_class text,
    detail text,
    updated_at timestamptz not null,
    primary key (as_of_date, snapshot_version, step),
    constraint batch_step_results_generation_fk
        foreign key (as_of_date, snapshot_version)
        references snapshot_generations (as_of_date, snapshot_version),
    constraint batch_step_results_status
        check (status in ('succeeded', 'transient_failed', 'permanent_failed', 'skipped')),
    constraint batch_step_results_attempts_positive check (attempts > 0)
);

create index snapshot_generations_status_idx on snapshot_generations (status, as_of_date);
create index batch_step_results_lookup_idx on batch_step_results (as_of_date, step);

insert into published_pointer (id, as_of_date, snapshot_version, published_at)
select 1, coalesce((select max(bucket) from daily_candles), date '1970-01-01'), 1, now();

insert into snapshot_generations (as_of_date, snapshot_version, status, corrected, created_at)
select as_of_date, snapshot_version, 'published', false, published_at
from published_pointer;
