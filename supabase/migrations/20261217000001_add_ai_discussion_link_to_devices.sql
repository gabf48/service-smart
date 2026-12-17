-- Add AI discussion link field to service_devices table
-- Allows storing a link to AI discussion about the device

ALTER TABLE public.service_devices
ADD COLUMN IF NOT EXISTS ai_discussion_link TEXT NOT NULL DEFAULT '';

-- Add comment for documentation
COMMENT ON COLUMN public.service_devices.ai_discussion_link IS 'Link către discuția AI despre acest device (ex. ChatGPT, Claude, etc.)';