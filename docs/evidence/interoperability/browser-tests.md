# Browser tests of consent, bring-your-own-key and the peer

These ran against a stand-in model provider and the locally served demonstration peer (`peer-site/`, origin 127.0.0.1:5180). They are NOT public cross-site results and NOT real-model results.

| Test | Result |
| --- | --- |
| without a key the agents run in labeled demonstration mode (`byok.spec.ts`) | passed |
| a visitor's own key runs the network on their model and goes only to that provider (`byok.spec.ts`) | passed |
| the key is stored only when the visitor asks, and can be removed (`byok.spec.ts`) | passed |
| an unrecognized key asks for the provider instead of guessing (`byok.spec.ts`) | passed |
| axe: the model settings panel (`byok.spec.ts`) | passed |
| a partner on another origin is contacted only after the visitor allows it (`peer.spec.ts`) | passed |
| declining sends nothing to the partner and the answer says so (`peer.spec.ts`) | passed |
| pressing Escape on the consent dialog counts as a refusal (`peer.spec.ts`) | passed |
