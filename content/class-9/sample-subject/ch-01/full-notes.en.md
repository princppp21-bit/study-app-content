# Remote Sync Test — Full Notes (Class 9)

> **Notice:** This is a **Remote Sync Verification** test document served from the static content repository. It is **not** CBSE syllabus content.

## 1. Remote Fetch & Local Cache Check

- Loaded dynamically over HTTPS from `manifest/catalog.json` (`assetPath`).
- Automatically cached in IndexedDB (`cached_markdown`) after first view.
- Supports offline download via Capacitor `Filesystem`.

## 2. KaTeX Math & Chemistry Checks

Inline math expression: $a^2 + b^2 = c^2$ and reaction enthalpy $\Delta H < 0$.

Quadratic formula (block):

$$
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
$$

Balanced chemical equation (block):

$$
\mathrm{Zn(s) + H_2SO_4(aq) \longrightarrow ZnSO_4(aq) + H_2(g)\uparrow}
$$

## 3. Verification Matrix

| Check | Format | Expected Behavior |
| :--- | :--- | :--- |
| Full Notes | `.md` | Sanitized HTML + KaTeX |
| Sample PDF | `.pdf` | English fallback + Fit-to-Width |
| Sample Map | `.svg` | Focal-point pinch & fullscreen |
