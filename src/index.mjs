import * as anthropic from './providers/anthropic.mjs';
import * as copilot from './providers/copilot.mjs';
import * as kimi from './providers/kimi.mjs';
import * as glm from './providers/glm.mjs';
import * as qwen from './providers/qwen.mjs';
import * as xiaomi from './providers/xiaomi.mjs';
import * as deepseek from './providers/deepseek.mjs';

// OpenAI is deliberately absent: chatgpt.com/pricing renders its digits client-side per currency,
// they appear in no served HTML and no Wayback snapshot, and there is no public pricing API. Under
// the project rule (omit anything we cannot verify from the vendor's own page) ChatGPT has no row.
// See README for the options if that should change.
export const providers = [anthropic, copilot, kimi, glm, qwen, xiaomi, deepseek];
