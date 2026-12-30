/**
 * ============================================================
 * CUSTOM NODE: XPredicate  v1
 * ============================================================
 *
 * Name:        XPredicate
 * Description: Evaluates a dynamic JavaScript condition against
 *              nodeState, ESVs, and Next-Gen scripting bindings
 *              returning true or false.
 * Category:    Decision
 * Tags:        Decision, utilities, predicate, condition, nodestate
 *
 * OUTCOMES:
 * ─────────────────────────────────────────────────────────
 *   true   — Condition evaluated to truthy
 *   false  — Condition evaluated to falsy
 *   error  — Runtime/syntax exception (when errorOutcome enabled)
 *
 * NATIVE NEXT-GEN BINDINGS + HELPERS (bare or via `this`):
 * ─────────────────────────────────────────────────────────
 *   nodeState, action, logger, properties, outcomes,
 *   httpClient, cacheManager, openidm, idRepository,
 *   callbacks, callbacksBuilder, cookieHelper,
 *   requestHeaders, requestParameters, requestCookies, systemEnv,
 *   esv(keyOrEsv, pathOrDefault, fallback)
 *
 * ─────────────────────────────────────────────────────────
 * EXAMPLES / RECIPES:
 * ─────────────────────────────────────────────────────────
 *
 * Example 1: Check if an attribute is defined in nodeState
 *   expression: nodeState.isDefined("username")
 *
 * Example 2: State value comparison
 *   expression: nodeState.get("lastSigninMethod") === "passkey"
 *
 * Example 3: Feature toggle check with state bypass check
 *   // Checks toggleMfa in esv.feature.config JSON, and verifies skipMfa isn't set
 *   expression: esv("toggleMfa") && !nodeState.get("skipMfa")
 *
 * Example 4: Check email domain or format
 *   expression: nodeState.isDefined("mail") && String(nodeState.get("mail")).toLowerCase().indexOf("@example.com") !== -1
 *
 * Example 5: Inspect request headers (e.g. mobile detection)
 *   expression: String(requestHeaders.get("user-agent") || "").indexOf("Mobile") !== -1
 *
 * Example 6: Multi-line function body with return
 *   expression:
 *     var user = nodeState.getObject("managedUser");
 *     if (!user) return false;
 *     return user.accountStatus === "active" && !user.isLocked;
 *
 * Example 7: CacheManager / Session check
 *   expression: cacheManager.get("active_session:" + nodeState.get("_id")) !== null
 * ============================================================
 */

(function () {
    var desc = String(properties.description || "").trim();
    var shouldLog = Boolean(properties.logEvaluations);
    var rawCode = properties.expression;

    if (rawCode === null || rawCode === undefined || String(rawCode).trim() === "") {
        if (shouldLog) {
            logger.warn("⚠️ XPredicate: No expression configured; routing to false" + (desc ? " (" + desc + ")" : ""));
        }
        action.goTo("false");
        return;
    }

    function esv(keyOrEsv, pathOrDefault, fallback) {
        var keyStr = String(keyOrEsv).trim();
        var isExplicitEsv = keyStr.indexOf("esv.") === 0;
        var hasExplicitPath = arguments.length >= 3 || (isExplicitEsv && typeof pathOrDefault === "string" && pathOrDefault.length > 0);
        var esvVar = isExplicitEsv ? keyStr : "esv.feature.config";
        var jsonPath = hasExplicitPath ? String(pathOrDefault).trim() : (isExplicitEsv ? "" : keyStr);
        var defVal = arguments.length >= 3 ? fallback : (hasExplicitPath ? undefined : pathOrDefault);

        function coerceScalar(v) {
            if (v === null || v === undefined) return v;
            var s = String(v);
            if (s === "true") return true;
            if (s === "false") return false;
            return v;
        }

        try {
            var rawJson = systemEnv.getProperty(esvVar);
            if (rawJson !== null && rawJson !== undefined) {
                var parsed = null;
                var isStrLike = typeof rawJson === "string" || typeof rawJson.charAt === "function" || rawJson instanceof String;
                if (isStrLike) {
                    var trimmed = String(rawJson).trim();
                    if (trimmed.charAt(0) === "{" || trimmed.charAt(0) === "[") {
                        parsed = JSON.parse(trimmed);
                    }
                } else if (typeof rawJson === "object") {
                    parsed = rawJson;
                }
                if (parsed && typeof parsed === "object") {
                    if (!jsonPath) return parsed;
                    var parts = jsonPath.split(".");
                    var cur = parsed;
                    for (var i = 0; i < parts.length; i++) {
                        if (cur !== null && cur !== undefined && typeof cur === "object") {
                            cur = typeof cur.get === "function" ? cur.get(parts[i]) : cur[parts[i]];
                        } else {
                            cur = undefined;
                            break;
                        }
                    }
                    if (cur !== undefined && cur !== null) return cur;
                    return defVal;
                }
                if (isExplicitEsv && !jsonPath) {
                    return coerceScalar(rawJson);
                }
                if (isExplicitEsv && arguments.length === 2) {
                    return coerceScalar(rawJson);
                }
            }
        } catch (e) {}

        if (!isExplicitEsv) {
            var direct = systemEnv.getProperty(jsonPath);
            if (direct !== null && direct !== undefined) {
                return coerceScalar(direct);
            }
        }
        return defVal;
    }

    var cleaned = String(rawCode).trim();

    if (shouldLog) {
        var label = desc || (cleaned.length > 60 ? cleaned.slice(0, 57) + "..." : cleaned);
        logger.info("❗ XPredicate evaluating: " + label);
    }

    try {
        var compiledFn;
        var exprCandidate = cleaned.replace(/;+\s*$/, "");
        try {
            compiledFn = eval("(function() {\nreturn (\n" + exprCandidate + "\n);\n})");
        } catch (parseErr) {
            compiledFn = eval("(function() {\n" + cleaned + "\n})");
        }
        var isTrue = Boolean(compiledFn.call(this));

        if (shouldLog) {
            logger.info("ℹ️ XPredicate result: " + (isTrue ? "true" : "false"));
        }

        action.goTo(isTrue ? "true" : "false");
    } catch (err) {
        var errMsg = (err && (err.message || String(err))) || "Unknown error";
        logger.error("❌ XPredicate evaluation error: " + errMsg);

        var targetOutcome = String(properties.outcomeOnError || "error").trim().toLowerCase() === "false" ? "false" : "error";
        action.goTo(targetOutcome);
    }
}).call(this);
