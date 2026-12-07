alter table batch_step_results drop constraint batch_step_results_attempts_positive;
alter table batch_step_results
    add constraint batch_step_results_attempts_non_negative check (attempts >= 0);

create table operator_notices (
    id uuid primary key,
    as_of_date date not null,
    snapshot_version integer,
    kind text not null,
    step text not null,
    message text not null,
    created_at timestamptz not null
);

create index operator_notices_day_idx on operator_notices (as_of_date, created_at);
