CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref text NOT NULL UNIQUE,
  token_hash text NOT NULL UNIQUE,
  topic text NOT NULL UNIQUE,
  customer_name text NOT NULL,
  phone text NOT NULL,
  email text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_ngn integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ceo read conversations" ON public.conversations FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender text NOT NULL DEFAULT 'customer',
  body text NOT NULL,
  telegram_message_id bigint,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_conversation_idx ON public.messages (conversation_id, created_at);
CREATE INDEX messages_telegram_idx ON public.messages (telegram_message_id);
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ceo read messages" ON public.messages FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.telegram_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  owner_chat_id bigint,
  link_code text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.telegram_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ceo read telegram" ON public.telegram_settings FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
INSERT INTO public.telegram_settings (id) VALUES (1);

CREATE OR REPLACE FUNCTION public.ring_conversation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE t text;
BEGIN
  SELECT c.topic INTO t FROM public.conversations c WHERE c.id = NEW.conversation_id;
  IF t IS NOT NULL THEN
    PERFORM realtime.send('{}'::jsonb, 'changed', t, false);
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.ring_conversation() FROM public, anon, authenticated;
CREATE TRIGGER messages_ring AFTER INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.ring_conversation();