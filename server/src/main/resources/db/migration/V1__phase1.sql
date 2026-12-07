-- 1차 테이블. docs/erd.md의 사용자, 시세, 태그, 테마, 섹터, 모의 계좌 시작 분개.
-- 하이퍼테이블로 바꾸지 않는다. PK는 시간 컬럼을 포함한다.
-- 대화, 가설, 주문, 구독, 임베딩 컬럼은 없다.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE markets (
    code text PRIMARY KEY,
    name text NOT NULL,
    timezone text NOT NULL,
    currency text NOT NULL,
    quote_delay_seconds integer NOT NULL
);

CREATE TABLE market_holidays (
    market_code text NOT NULL REFERENCES markets (code),
    holiday_date date NOT NULL,
    name text,
    PRIMARY KEY (market_code, holiday_date)
);

CREATE TABLE users (
    id uuid PRIMARY KEY,
    email text NOT NULL,
    display_name text,
    status text NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX users_email_lower_uidx ON users (lower(email));

CREATE TABLE auth_identities (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    provider text NOT NULL,
    provider_subject text NOT NULL,
    password_hash text,
    created_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX auth_identities_provider_uidx ON auth_identities (provider, provider_subject);

CREATE TABLE refresh_tokens (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash text NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX refresh_tokens_hash_uidx ON refresh_tokens (token_hash);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id, created_at DESC);

CREATE TABLE password_reset_tokens (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash text NOT NULL,
    expires_at timestamptz NOT NULL,
    used_at timestamptz,
    created_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX password_reset_tokens_hash_uidx ON password_reset_tokens (token_hash);
CREATE INDEX password_reset_tokens_user_idx ON password_reset_tokens (user_id, created_at DESC);

CREATE TABLE themes (
    id uuid PRIMARY KEY,
    code text NOT NULL UNIQUE,
    name text NOT NULL,
    description text,
    status text NOT NULL,
    created_at timestamptz NOT NULL
);

CREATE TABLE user_profiles (
    user_id uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    investment_style text,
    onboarded_at timestamptz
);

CREATE TABLE user_theme_interests (
    user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    theme_id uuid NOT NULL REFERENCES themes (id),
    created_at timestamptz NOT NULL,
    PRIMARY KEY (user_id, theme_id)
);

CREATE TABLE watchlists (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name text NOT NULL,
    is_primary boolean NOT NULL,
    created_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX watchlists_one_primary_uidx ON watchlists (user_id) WHERE is_primary;
CREATE INDEX watchlists_user_idx ON watchlists (user_id);

CREATE TABLE stocks (
    id uuid PRIMARY KEY,
    market_code text NOT NULL REFERENCES markets (code),
    symbol text NOT NULL,
    name text NOT NULL,
    name_en text,
    currency text NOT NULL,
    asset_class text NOT NULL,
    status text NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX stocks_market_symbol_uidx ON stocks (market_code, symbol);

CREATE TABLE watchlist_items (
    watchlist_id uuid NOT NULL REFERENCES watchlists (id) ON DELETE CASCADE,
    stock_id uuid NOT NULL REFERENCES stocks (id),
    position integer NOT NULL,
    created_at timestamptz NOT NULL,
    PRIMARY KEY (watchlist_id, stock_id)
);

CREATE TABLE instrument_codes (
    stock_id uuid NOT NULL REFERENCES stocks (id) ON DELETE CASCADE,
    vendor text NOT NULL,
    code text NOT NULL,
    PRIMARY KEY (stock_id, vendor)
);

CREATE UNIQUE INDEX instrument_codes_vendor_uidx ON instrument_codes (vendor, code);

CREATE TABLE macro_assets (
    code text PRIMARY KEY,
    name text NOT NULL,
    asset_class text NOT NULL,
    currency text NOT NULL,
    source text
);

CREATE TABLE macro_daily (
    asset_code text NOT NULL REFERENCES macro_assets (code),
    bucket date NOT NULL,
    value numeric(24, 4) NOT NULL,
    source text NOT NULL,
    ingested_at timestamptz NOT NULL,
    PRIMARY KEY (asset_code, bucket)
);

CREATE TABLE daily_candles (
    stock_id uuid NOT NULL REFERENCES stocks (id) ON DELETE CASCADE,
    bucket date NOT NULL,
    open numeric(19, 4) NOT NULL,
    high numeric(19, 4) NOT NULL,
    low numeric(19, 4) NOT NULL,
    close numeric(19, 4) NOT NULL,
    volume numeric(24, 4) NOT NULL,
    amount numeric(24, 4),
    price_basis text NOT NULL,
    source text NOT NULL,
    ingested_at timestamptz NOT NULL,
    PRIMARY KEY (stock_id, bucket)
);

CREATE TABLE investor_flows (
    stock_id uuid NOT NULL REFERENCES stocks (id) ON DELETE CASCADE,
    trade_date date NOT NULL,
    investor_type text NOT NULL,
    buy_quantity numeric(24, 4) NOT NULL,
    sell_quantity numeric(24, 4) NOT NULL,
    net_quantity numeric(24, 4) NOT NULL,
    buy_amount numeric(24, 4) NOT NULL,
    sell_amount numeric(24, 4) NOT NULL,
    net_amount numeric(24, 4) NOT NULL,
    source text NOT NULL,
    ingested_at timestamptz NOT NULL,
    PRIMARY KEY (stock_id, trade_date, investor_type)
);

CREATE TABLE fx_rates (
    pair text NOT NULL,
    rate_date date NOT NULL,
    rate numeric(19, 6) NOT NULL,
    source text NOT NULL,
    ingested_at timestamptz NOT NULL,
    PRIMARY KEY (pair, rate_date)
);

CREATE TABLE filings (
    id uuid PRIMARY KEY,
    stock_id uuid REFERENCES stocks (id),
    source text NOT NULL,
    source_filing_id text NOT NULL,
    form_type text,
    title text NOT NULL,
    filed_at timestamptz NOT NULL,
    period_end date,
    url text,
    summary text,
    summary_input_hash text,
    ingested_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX filings_source_uidx ON filings (source, source_filing_id);
CREATE INDEX filings_stock_filed_idx ON filings (stock_id, filed_at DESC);

CREATE TABLE financial_facts (
    id uuid PRIMARY KEY,
    stock_id uuid NOT NULL REFERENCES stocks (id) ON DELETE CASCADE,
    filing_id uuid REFERENCES filings (id),
    period_end date NOT NULL,
    period_type text NOT NULL,
    concept text NOT NULL,
    value numeric(24, 4) NOT NULL,
    unit text NOT NULL,
    source text NOT NULL,
    ingested_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX financial_facts_concept_uidx
    ON financial_facts (stock_id, period_end, period_type, concept, source);

CREATE TABLE daily_indicators (
    stock_id uuid NOT NULL REFERENCES stocks (id) ON DELETE CASCADE,
    trade_date date NOT NULL,
    per numeric(19, 4),
    pbr numeric(19, 4),
    ma_20 numeric(19, 4),
    ma_60 numeric(19, 4),
    return_1d numeric(12, 6),
    foreign_net_buy_streak integer,
    down_week_streak integer,
    computed_at timestamptz NOT NULL,
    PRIMARY KEY (stock_id, trade_date)
);

CREATE TABLE tag_definitions (
    code text PRIMARY KEY,
    label text NOT NULL,
    rule_version integer NOT NULL,
    description text NOT NULL,
    active boolean NOT NULL
);

CREATE TABLE stock_daily_tags (
    stock_id uuid NOT NULL REFERENCES stocks (id) ON DELETE CASCADE,
    trade_date date NOT NULL,
    tag_code text NOT NULL REFERENCES tag_definitions (code),
    rule_version integer NOT NULL,
    evidence jsonb NOT NULL,
    computed_at timestamptz NOT NULL,
    PRIMARY KEY (stock_id, trade_date, tag_code)
);

CREATE INDEX stock_daily_tags_date_idx ON stock_daily_tags (trade_date, tag_code);

CREATE TABLE tag_explanations (
    id uuid PRIMARY KEY,
    stock_id uuid NOT NULL REFERENCES stocks (id) ON DELETE CASCADE,
    tag_code text NOT NULL REFERENCES tag_definitions (code),
    input_hash text NOT NULL,
    explanation text NOT NULL,
    model text NOT NULL,
    valid_from date NOT NULL,
    valid_to date,
    created_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX tag_explanations_current_uidx
    ON tag_explanations (stock_id, tag_code) WHERE valid_to IS NULL;
CREATE UNIQUE INDEX tag_explanations_hash_uidx
    ON tag_explanations (stock_id, tag_code, input_hash);

CREATE TABLE theme_memberships (
    theme_id uuid NOT NULL REFERENCES themes (id) ON DELETE CASCADE,
    stock_id uuid NOT NULL REFERENCES stocks (id) ON DELETE CASCADE,
    valid_from date NOT NULL,
    valid_to date,
    weight numeric(12, 6),
    source text NOT NULL,
    PRIMARY KEY (theme_id, stock_id, valid_from)
);

CREATE INDEX theme_memberships_stock_idx ON theme_memberships (stock_id, valid_from);

ALTER TABLE theme_memberships
    ADD CONSTRAINT theme_memberships_no_overlap
    EXCLUDE USING gist (
        theme_id WITH =,
        stock_id WITH =,
        daterange(valid_from, valid_to, '[)') WITH &&
    );

CREATE TABLE theme_daily_metrics (
    theme_id uuid NOT NULL REFERENCES themes (id) ON DELETE CASCADE,
    trade_date date NOT NULL,
    universe text NOT NULL,
    flow_amount numeric(24, 4),
    total_amount numeric(24, 4),
    member_count integer NOT NULL,
    computed_at timestamptz NOT NULL,
    PRIMARY KEY (theme_id, trade_date, universe)
);

CREATE TABLE sectors (
    id uuid PRIMARY KEY,
    code text NOT NULL UNIQUE,
    name text NOT NULL,
    description text,
    status text NOT NULL,
    created_at timestamptz NOT NULL
);

CREATE TABLE sector_memberships (
    sector_id uuid NOT NULL REFERENCES sectors (id) ON DELETE CASCADE,
    stock_id uuid NOT NULL REFERENCES stocks (id) ON DELETE CASCADE,
    valid_from date NOT NULL,
    valid_to date,
    source text NOT NULL,
    PRIMARY KEY (sector_id, stock_id, valid_from)
);

CREATE INDEX sector_memberships_stock_idx ON sector_memberships (stock_id, valid_from);

ALTER TABLE sector_memberships
    ADD CONSTRAINT sector_memberships_no_overlap
    EXCLUDE USING gist (
        stock_id WITH =,
        daterange(valid_from, valid_to, '[)') WITH &&
    );

CREATE TABLE sector_daily_metrics (
    sector_id uuid NOT NULL REFERENCES sectors (id) ON DELETE CASCADE,
    trade_date date NOT NULL,
    universe text NOT NULL,
    member_count integer NOT NULL,
    rs_ratio numeric(12, 6),
    rs_momentum numeric(12, 6),
    quadrant text,
    benchmark_code text,
    computed_at timestamptz NOT NULL,
    PRIMARY KEY (sector_id, trade_date, universe)
);

CREATE TABLE mock_accounts (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    currency text NOT NULL,
    cash_balance numeric(19, 4) NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL
);

CREATE TABLE mock_cash_entries (
    id uuid PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES mock_accounts (id) ON DELETE CASCADE,
    order_id uuid,
    fill_id uuid,
    amount numeric(19, 4) NOT NULL,
    balance_after numeric(19, 4) NOT NULL,
    reason text NOT NULL,
    created_at timestamptz NOT NULL
);

CREATE INDEX mock_cash_entries_account_idx ON mock_cash_entries (account_id, created_at);
