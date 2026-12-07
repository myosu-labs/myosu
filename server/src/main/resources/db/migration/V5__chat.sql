create table chat_sessions (
    id uuid primary key,
    user_id uuid not null references users (id),
    title text,
    created_at timestamptz not null,
    updated_at timestamptz not null
);

create index chat_sessions_user_idx on chat_sessions (user_id, updated_at desc);

create table chat_messages (
    id uuid primary key,
    session_id uuid not null references chat_sessions (id),
    role text not null,
    status text not null,
    text text not null,
    components jsonb not null,
    context jsonb,
    idempotency_key text,
    created_at timestamptz not null,
    constraint chat_messages_role check (role in ('user', 'assistant')),
    constraint chat_messages_status check (status in ('pending', 'completed', 'failed'))
);

create index chat_messages_session_idx on chat_messages (session_id, created_at);
create unique index chat_messages_idem_uidx on chat_messages (session_id, idempotency_key) where idempotency_key is not null;
