-- Business Prospects: companies LLC approaches before they become customers.
-- Deliberately separate from `accounts` (Corporate Customers) and with NO unique
-- constraints on company or contact, so a prospect can be edited, deleted and
-- re-added at any time without duplicate-record errors.

CREATE TABLE IF NOT EXISTS business_prospects (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name          text NOT NULL,
  contact_name          text,
  contact_email         text,
  contact_phone         text,
  position              text,
  website               text,
  industry              text,
  address               text,
  status                text NOT NULL DEFAULT 'new_prospect'
                        CHECK (status IN ('new_prospect','email_sent','follow_up','meeting_scheduled','not_interested')),
  source                text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','intro_meeting')),
  services_of_interest  text[] NOT NULL DEFAULT '{}',
  last_contacted_at     timestamptz,
  next_follow_up_at     timestamptz,
  follow_up_reason      text,
  follow_up_status      text NOT NULL DEFAULT 'pending' CHECK (follow_up_status IN ('pending','done')),
  follow_up_notes       text,
  assigned_employee_id  uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_by            uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS business_prospects_status_idx  ON business_prospects (status);
CREATE INDEX IF NOT EXISTS business_prospects_email_idx   ON business_prospects (lower(contact_email));
CREATE INDEX IF NOT EXISTS business_prospects_created_idx ON business_prospects (created_at DESC);

CREATE TABLE IF NOT EXISTS prospect_activities (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id  uuid NOT NULL REFERENCES business_prospects(id) ON DELETE CASCADE,
  type         text NOT NULL CHECK (type IN ('intro_email','follow_up_email','phone_call','response','note')),
  body         text,
  occurred_at  timestamptz NOT NULL DEFAULT now(),
  created_by   uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS prospect_activities_prospect_idx ON prospect_activities (prospect_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS prospect_meetings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id   uuid NOT NULL REFERENCES business_prospects(id) ON DELETE CASCADE,
  starts_at     timestamptz NOT NULL,
  duration_min  integer NOT NULL DEFAULT 30,
  status        text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','cancelled','rescheduled')),
  outcome       text,
  notes         text,
  source        text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','intro_calendar')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS prospect_meetings_prospect_idx ON prospect_meetings (prospect_id, starts_at DESC);
-- One live meeting per time slot: this is what stops two visitors booking the same slot.
CREATE UNIQUE INDEX IF NOT EXISTS prospect_meetings_live_slot_idx
  ON prospect_meetings (starts_at) WHERE status = 'scheduled';

-- Same posture as the other internal tables: the API uses the service role.
ALTER TABLE business_prospects  ENABLE ROW LEVEL SECURITY;
ALTER TABLE prospect_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE prospect_meetings   ENABLE ROW LEVEL SECURITY;
