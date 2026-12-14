// Public indicative rates. Both planning preview and server-side quote use this module.
export const rules = {
    base: [14000,23000,10,15],
    cms: [5000,9000,3,5],
    commerce: [12000,24000,7,14],
    accounts: [9000,17000,6,10],
    integration: [4000,10000,3,6],
    spatial: [10000,22000,6,12],
};

export function estimate(extras) {
    const scope = [...new Set(extras)];
    if (scope.some(item => !Object.hasOwn(rules,item) || item === "base")) throw Error("scope");
    const [min,max,daysMin,daysMax] = scope.reduce(
        (sum,key) => sum.map((n,i) => n + rules[key][i]), rules.base);
    return { min,max,daysMin,daysMax,scope,currency:"SEK",version:"2026-12-14" };
}
