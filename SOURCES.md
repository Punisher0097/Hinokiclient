# Sources of the design

## Library parts

| Part | Where on the site | License | Changed |
| --- | --- | --- | --- |
| [Magic UI, Border Beam](https://magicui.design/docs/components/border-beam) | Edge of the result box, only while a check runs | MIT | Plain CSS |
| [React Bits, Spotlight Card](https://reactbits.dev/components/spotlight-card) | The three steps | MIT + Commons Clause: free in our own sites, never pass it on as a library | Our colours and radius |
| [Magic UI, Number Ticker](https://magicui.design/docs/components/number-ticker) | Live ZEC numbers | MIT | Plain CSS and one frame loop, no library |
| [Magic UI, Animated Beam](https://magicui.design/docs/components/animated-beam) | The route between two chains in the swap status | MIT | Plain CSS, moves only while something moves |
| [React Bits, Status Mark](https://reactbits.dev) | Steps of a swap | MIT + Commons Clause, as above | Redrawn, plain CSS |

`SOURCES.json` holds the exact files. None of them was used in an earlier project.

Structure only, no code taken: [Currency Swap](https://21st.dev/@emiralbayrak038/components/currency-swap) and [Swap Ticket](https://21st.dev/@ssychui/components/swap-ticket) on 21st.dev, for the two stacked fields with a round button between them.

The look of the site was inspired by the free design [Vaultshield](https://motionsites.ai/design/vaultshield) by MotionSites: a warm beige studio, navy letters on the left, one bright button, glossy coins on a clear rail. We used only its public preview. Code, pictures and film are our own. The smooth wheel is [Lenis](https://github.com/darkroomengineering/lenis), MIT.

## Programs and services

| | Used for | License or terms |
| --- | --- | --- |
| [zakura-core/common](https://github.com/zakura-core/common) | The verifier | MIT or Apache-2.0 |
| [solana-foundation/dvp](https://github.com/solana-foundation/dvp) | OTC on devnet, and its program file in `tests/fixtures/` | MIT |
| [@pump-fun/pump-sdk](https://www.npmjs.com/package/@pump-fun/pump-sdk) | Launch | MIT |
| [NEAR Intents 1Click](https://docs.near-intents.org) | Swap and Bridge | Service |
| [Jupiter](https://developers.jup.ag) | Trade | Service |
| [GeckoTerminal](https://www.geckoterminal.com) | Price chart | Service, linked under the chart |
| [zecblock.com](https://zecblock.com/docs.md) | Quantum meter | Service, linked under the numbers |

## Artwork

Banner and logo come from the project owner: `art/banner.jpg`, `art/logo.jpg`, and since 30 December 2026 the glass flower `art/flower.webp`. The logo now is `art/rosette.webp`: the same flower in amber and hinoki wood, with a gold Z.
`scripts/art/logo.py` cuts it out and makes every size. The answers of a check show the same logo, whole or in pieces.
The scene of the start page, the room, the rolling logos and the stack are our own 3D model, rendered with Blender: `scripts/art/scene.py` and `scripts/art/props.py`.

## Fonts

| | License |
| --- | --- |
| [Inter Tight](https://fontsource.org/fonts/inter-tight) | OFL-1.1 |

## Byte board and NU9 tracker

- React Bits, CursorGrid: the light under the pointer on the byte map. Only the idea and its falloff, written new for a plain canvas in `ui/byte/Map.tsx`. https://reactbits.dev
- 21st.dev, Rank Bars by Eugene Shilow: the rows of the board, written new in `ui/byte/Tables.tsx`. https://21st.dev/@eugeneshilow/components/rank-bars
- 21st.dev, Timeline 06 by shadcn/ui blocks: "What changed" on `/nu9`. https://21st.dev/@shadcnui-blocks/components/timeline-06
- Magic UI, Number Ticker: the shared counter.
- Inter Tight, SIL Open Font License, as static files in `lib/fonts` for the pictures.
