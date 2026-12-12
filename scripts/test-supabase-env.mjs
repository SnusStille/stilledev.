#!/usr/bin/env node
// Vad som händer när nycklarna är ifyllda men fältet fick med sig ett
// mellanslag, en radbrytning, eller ett avslutande snedstreck.
//
// Det här är den tråkigaste sortens fel: panelen säger "kunde inte ladda" och
// pekar på sig själv, medan orsaken är ett osynligt tecken i en miljövariabel
// som såg ifylld ut. Testet låser fast att adressen blir rätt oavsett.
//
// Körs utan nätverk. Vi läser vilken URL som *skulle* anropas, inte svaret.

import { isConfigured } from "../lib/supabase.mjs";

let passed = 0;
let failed = 0;

function check(label, actual, expected) {
    const ok = actual === expected;
    if (ok) {
        passed += 1;
        console.log(`  ok    ${label}`);
    } else {
        failed += 1;
        console.log(`  FAIL  ${label}\n        fick:     ${JSON.stringify(actual)}\n        förväntat: ${JSON.stringify(expected)}`);
    }
}

// Fångar adressen som lib skickar, utan att röra nätverket.
let seen = null;
globalThis.fetch = async (url) => {
    seen = String(url);
    return {
        ok: true,
        status: 200,
        headers: { get: () => "0-0/0" },
        text: async () => "[]",
        json: async () => [],
    };
};

const { db } = await import("../lib/supabase.mjs");

const KEY = "sb_secret_test";
const clean = "https://abcdefgh.supabase.co";
const expected = `${clean}/rest/v1/dev_access`;

console.log("SUPABASE_URL");

// 1. Det vanliga fallet.
process.env.SUPABASE_URL = clean;
process.env.SUPABASE_SERVICE_ROLE_KEY = KEY;
seen = null;
await db.select("dev_access");
check("en ren URL används som den är", seen, expected);

// 2. Avslutande snedstreck — lätt att få med från projektets URL.
process.env.SUPABASE_URL = `${clean}/`;
seen = null;
await db.select("dev_access");
check("ett avslutande snedstreck ger inget dubbelt snedstreck", seen, expected);

// 3. Flera snedstreck.
process.env.SUPABASE_URL = `${clean}///`;
seen = null;
await db.select("dev_access");
check("flera snedstreck städas bort", seen, expected);

// 4. Radbrytning från copy-paste. Det här var felet som inte syntes.
process.env.SUPABASE_URL = `${clean}\n`;
seen = null;
await db.select("dev_access");
check("en radbrytning på slutet tas bort", seen, expected);

// 5. Mellanslag runt om.
process.env.SUPABASE_URL = `  ${clean}  `;
seen = null;
await db.select("dev_access");
check("mellanslag runt om tas bort", seen, expected);

// 6. Allt på en gång — verkligheten.
process.env.SUPABASE_URL = `  ${clean}/ \n`;
seen = null;
await db.select("dev_access");
check("mellanslag, snedstreck och radbrytning samtidigt", seen, expected);

console.log("\nisConfigured()");

process.env.SUPABASE_URL = clean;
process.env.SUPABASE_SERVICE_ROLE_KEY = KEY;
check("sant när båda är ifyllda", isConfigured(), true);

process.env.SUPABASE_URL = `${clean}\n`;
process.env.SUPABASE_SERVICE_ROLE_KEY = `${KEY}\n`;
check("sant även med radbrytning", isConfigured(), true);

process.env.SUPABASE_URL = "";
process.env.SUPABASE_SERVICE_ROLE_KEY = KEY;
check("falskt när URL saknas", isConfigured(), false);

process.env.SUPABASE_URL = "   ";
process.env.SUPABASE_SERVICE_ROLE_KEY = KEY;
check("falskt när URL bara är mellanslag", isConfigured(), false);

process.env.SUPABASE_URL = clean;
process.env.SUPABASE_SERVICE_ROLE_KEY = "";
check("falskt när nyckeln saknas", isConfigured(), false);

process.env.SUPABASE_URL = clean;
process.env.SUPABASE_SERVICE_ROLE_KEY = "  \n ";
check("falskt när nyckeln bara är blanksteg", isConfigured(), false);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
