# UIverse components

[UIverse](https://uiverse.io/) is a copy-paste library of HTML/CSS components —
it is **not** distributed as an npm package, so it can't be `npm install`ed.

## How to add a component

1. Go to [uiverse.io](https://uiverse.io/), pick a component, copy its code.
2. Paste its CSS into [`uiverse.css`](./uiverse.css) (rename classes with a `uiverse-` prefix to avoid collisions).
3. Create a React wrapper in this folder (see `UiverseButton.tsx` / `UiverseCard.tsx`).
4. Import and use it anywhere:

```tsx
import UiverseButton from "@/components/uiverse/UiverseButton";

<UiverseButton onClick={() => alert("Hi")}>Click me</UiverseButton>;
```

## Included so far

| Component | Source style |
|---|---|
| `UiverseButton` | Neumorphic button |
| `UiverseCard` | Glassmorphism card |
