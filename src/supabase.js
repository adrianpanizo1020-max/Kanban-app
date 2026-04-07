import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://kdghlemofdlznyknmcfn.supabase.co'
const supabaseKey = 'sb_publishable_01d0dHhf3FfRYGD6RkO8oQ_xnLhiQ_t'

export const supabase = createClient(supabaseUrl, supabaseKey)