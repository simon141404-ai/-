-- Remove a legacy permissive INSERT policy that bypassed the stricter
-- newsletter_public_subscribe check for unsubscribed_at.
drop policy if exists newsletter_public_insert on public.newsletter_subscribers;
