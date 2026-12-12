// © 2026 Stilledev. All rights reserved.
//
// Reading a JSON request body, on whichever runtime the deploy is using.
//
// Vercel has moved its Node functions onto the Web-standard Request, which has
// json() and no event emitter. The older Node-style handler receives a stream
// with events and no json(). Handlers written against one shape 400 on the
// other — and the failure looks like a bad password, not a bad assumption.
//
// This exists so there is one answer to "how do I read the body", and so the
// next handler does not have to rediscover it.

const MAX_BYTES = 4096;

export default function readJsonBody(request) {
    if (request && typeof request.json === "function") {
        return request.json().catch(function () {
            throw new Error("bad json");
        });
    }

    return new Promise(function (resolve, reject) {
        let raw = "";
        let size = 0;

        request.on("data", function (chunk) {
            size += chunk.length;
            if (size > MAX_BYTES) {
                reject(new Error("too large"));
                request.destroy();
                return;
            }
            raw += chunk;
        });

        request.on("end", function () {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            } catch (error) {
                reject(new Error("bad json"));
            }
        });

        request.on("error", reject);
    });
}
