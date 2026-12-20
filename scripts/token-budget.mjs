#!/usr/bin/env node
// Keep the always-on prompt lean: cap token estimate and rule count.
import { CONTRACT } from '../index.js';
import { estimateTokens } from './lib.mjs';

// Budget is only a size check, never evidence of answer quality. Runtime examples
// are kept offline until no-plugin vs candidate behavioural evidence is available.
const MAX_TOKENS = 380;
const MAX_RULES = 6;

const tokens = estimateTokens(CONTRACT);
const rules = CONTRACT.split('\n').filter((line) => /^\s*\d+\./.test(line)).length;
const ok = tokens <= MAX_TOKENS && rules <= MAX_RULES;

console.log(`CONTRACT: ~${tokens} tokens (budget ${MAX_TOKENS}) · ${rules} rules (budget ${MAX_RULES}) · ${CONTRACT.length} chars`);
console.log(ok ? 'token-budget ok' : 'token-budget EXCEEDED');
process.exit(ok ? 0 : 1);
