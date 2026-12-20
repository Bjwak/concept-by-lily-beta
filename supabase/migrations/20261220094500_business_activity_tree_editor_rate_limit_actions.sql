alter table private.business_activity_rate_limits
 drop constraint if exists business_activity_rate_limits_action_check;
alter table private.business_activity_rate_limits
 add constraint business_activity_rate_limits_action_check
 check (action = any (array['participant_create'::text,'gift_submit'::text,'tree_customize'::text,'tree_claim_edit'::text]));
