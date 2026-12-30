# XPredicate Custom Node for PingOne AIC

Stop creating dozens of tiny 20-line Scripted Decision Nodes just to check a condition on `nodeState`, headers, or ESVs. **XPredicate** evaluates any inline JavaScript expression or multi-line predicate directly from node configuration and routes cleanly to `true`, `false`, or `error`.

A 100% self-contained custom node for PingOne Advanced Identity Cloud (AIC) with zero library dependencies — giving your expressions full access to native Next-Gen bindings plus a built-in `esv(...)` helper.

## Overview

Drop **XPredicate** onto any journey canvas, enter a one-line expression (e.g. `nodeState.isDefined("username")`) or a multi-line function body with `return`, and wire up the `true` / `false` (and optional `error`) outcomes. No separate Auth Script required.

## Why Use XPredicate?

- **Eliminate Micro-Script Sprawl** - Replace dozens of single-purpose boolean decision scripts (`HasSession`, `IsMobile`, `CheckFlag`, `HasEmail`) with one configurable node
- **Single-Line or Multi-Line Logic** - Supports concise expressions (`nodeState.get("authLevel") >= 2`) as well as multi-line bodies with explicit `return` statements
- **Full Native Next-Gen Bindings** - Expressions have direct access to `nodeState`, `openidm`, `idRepository`, `cacheManager`, `httpClient`, `systemEnv`, `requestHeaders`, `requestParameters`, `requestCookies`, `callbacks`, `callbacksBuilder`, `cookieHelper`, `properties`, `logger`, and `action`
- **Built-in `esv()` Helper** - Read JSON ESV dot-paths or scalar ESVs inline (`esv("toggleMfa")`, `esv("esv.my.config", "auth.mode", "standard")`) with automatic boolean coercion
- **Configurable Error Routing** - Route syntax/runtime exceptions to `error` (default) or fail closed to `false` via `outcomeOnError`
- **100% Self-Contained** - Zero `require()` dependencies; portable across all realms and tenants

## Files

- **XPredicate.nodeTypes.json** - Node type definition with properties and configuration
- **XPredicate.nodeTypes.js** - Self-contained node implementation script

---

## Method 1: Import Using Frodo CLI

[Frodo](https://github.com/rockcarver/frodo-cli) is a command-line tool for managing PingOne AIC configurations. Use it to import the XPredicate custom node definition.

### Prerequisites

- Frodo CLI installed: `npm install -g @rockcarver/frodo-cli`
- Frodo authenticated with your PingOne AIC environment
- Access to this repository

### Import Steps

1. **Export existing node types** (optional, for backup):
   ```bash
   frodo node export
   ```

2. **Import the XPredicate node type**:
   ```bash
   frodo node import -f XPredicate.nodeTypes.json
   ```

3. **Verify import** (optional):
   ```bash
   frodo node list
   ```

The **XPredicate** node will now appear in your custom nodes list in the Node Designer and Journey Editor.

---

## Method 2: Manual Creation of Custom Node

If you prefer to create the custom node manually through the PingOne AIC UI, follow these steps based on the [PingOne AIC Node Designer Guide](https://docs.pingidentity.com/pingoneaic/journeys/node-designer.html):

### Step 1: Access Custom Nodes

1. In the Advanced Identity Cloud admin console, in either realm, go to **Journeys > Custom Nodes** and click **New Custom Node**.

   **Note:** Custom nodes are global objects and can be accessed from any realm.

---

### Step 2: Details Section

2. In the **Details** section, enter:

   | Field | Value |
   |-------|-------|
   | **Name** | XPredicate |
   | **Description** | Evaluates a dynamic JavaScript condition against nodeState, ESVs, and Next-Gen scripting bindings returning true or false. |
   | **Category** | (Optional) Decision |
   | **Tags** | `Decision`, `utilities` |

---

### Step 3: Properties Section

3. Add the following 4 properties in the **Properties** section:

   | Name | Label | Type | Required | Default | Description |
   |------|-------|------|----------|---------|-------------|
   | `expression` | JavaScript Predicate / Expression | STRING | Yes | `nodeState.isDefined("username")` | Inline JS condition or multi-line body returning truthy/falsy |
   | `description` | Description / Note | STRING | No | `""` | Optional note describing the business purpose (also used in logs) |
   | `logEvaluations` | Log Evaluations | BOOLEAN | No | `false` | Logs the evaluated expression label and `true`/`false` result |
   | `outcomeOnError` | Outcome on Error | STRING | No | `error` | `error` (default) or `false` on evaluation exception |

---

### Step 4: Settings Section

4. Configure the node behavior in the **Settings** section:

   | Setting | Value |
   |---------|-------|
   | **Outcomes** | `true`, `false` |
   | **Require Script Inputs** | (Leave blank) |
   | **Require Script Outputs** | (Leave blank) |
   | **Error Outcome** | Enabled |

---

### Step 5: Script Section

5. Paste the entire contents of `XPredicate.nodeTypes.js` into the JavaScript editor.

   **Note:** Custom node scripts live inside the custom node definition and do not appear under **Scripts > Auth Scripts**.

---

### Step 6: Save Your Changes

6. Click **Save** to create the custom node. It will be available across all realms in the journey editor.

---

## Expression Recipes

### 1. Check Whether a State Key Is Defined
```javascript
nodeState.isDefined("username")
```

### 2. Compare a State Value
```javascript
nodeState.get("lastSigninMethod") === "passkey"
```

### 3. Feature Flag Combined with State Bypass
*(Uses the built-in `esv()` helper, which checks `esv.feature.config` by default when the key does not start with `esv.`, or reads any explicit ESV when prefixed with `esv.`)*

```javascript
// Shorthand lookup in esv.feature.config JSON:
esv("toggleMfa", true) && !nodeState.get("skipMfa")

// Explicit ESV + nested dot-path + fallback:
esv("esv.auth.policy", "mfa.enforced", true) && !nodeState.get("skipMfa")
```

### 4. Email Domain Check
```javascript
nodeState.isDefined("mail") && String(nodeState.get("mail")).toLowerCase().indexOf("@example.com") !== -1
```

### 5. Request Header Inspection (e.g. Mobile Detection)
```javascript
String(requestHeaders.get("user-agent") || "").indexOf("Mobile") !== -1
```

### 6. Multi-Line Function Body with Explicit `return`
```javascript
var user = nodeState.getObject("managedUser");
if (!user) return false;
return user.accountStatus === "active" && !user.isLocked;
```

### 7. CacheManager Check
```javascript
cacheManager.get("active_session:" + nodeState.get("_id")) !== null
```

### Best Practices

- **Keep expressions readable and side-effect free** - Use XPredicate strictly for boolean branching; put complex multi-step business logic or external integrations in dedicated Scripted Decision Nodes
- **Always coerce Java Strings before calling JS methods** - Wrap values from `requestHeaders`, `requestParameters`, or `nodeState` with `String(...)` and use ES5 methods (`indexOf` instead of `.includes()`)
- **Fill in `description`** - Gives your journey canvas and evaluation logs clear, self-documenting intent
- **Use `outcomeOnError: "false"` when failing closed** - Ensures unexpected null dereferences route safely without crashing the flow

---

## Reference Documentation

- [PingOne AIC Node Designer Guide](https://docs.pingidentity.com/pingoneaic/journeys/node-designer.html)
- [PingOne AIC Scripted Decision Node API](https://docs.pingidentity.com/pingoneaic/am-scripting/scripting-api-node.html)

---

## File Structure

```
p1aic-xpredicate/
├── README.md
├── XPredicate.nodeTypes.json    # Node definition
└── XPredicate.nodeTypes.js      # Implementation script
```

---

## Troubleshooting

**Expression throws a syntax error:**
- If your logic has multiple statements (`var x = ...; return ...;`), make sure it ends with an explicit `return` statement
- Remember PingOne AIC evaluates custom nodes in Rhino — stick to ES5 syntax (`var`, `indexOf`, `function () {}`)

**`esv(...)` returns `undefined`:**
- When passing a key without an `esv.` prefix, `esv()` looks inside `esv.feature.config` first, then falls back to `systemEnv.getProperty(key)`
- For any other JSON ESV, pass the explicit ESV name as the first argument: `esv("esv.my.config", "path.to.key", defaultVal)`

**Frodo import fails:**
- Verify Frodo authentication: `frodo info`
- Check JSON file is valid: `jq . XPredicate.nodeTypes.json`

---

## Support

For issues or questions:
1. Check the [PingOne AIC documentation](https://docs.pingidentity.com/pingoneaic/)
2. Review node definition in `XPredicate.nodeTypes.json`
3. Verify script implementation in `XPredicate.nodeTypes.js`
