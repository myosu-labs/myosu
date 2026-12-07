-- ADR-006. A corrected generation stores new tag rows here and leaves the published base rows alone.

create table snapshot_tag_facts (
    as_of_date date not null,
    snapshot_version integer not null,
    stock_id uuid not null references stocks (id),
    tag_code text not null,
    trade_date date not null,
    label text not null,
    explanation text not null,
    rule_version integer not null,
    evidence jsonb not null,
    corrected boolean not null,
    primary key (as_of_date, snapshot_version, stock_id, tag_code, trade_date),
    constraint snapshot_tag_facts_generation_fk
        foreign key (as_of_date, snapshot_version)
        references snapshot_generations (as_of_date, snapshot_version)
);
