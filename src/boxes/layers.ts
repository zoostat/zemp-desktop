// The layers of a layered plot (release 0.1, step 24a; `docs/design/boxes.md`). A plot is
// begun by a call (`staff.plot(x: tenure, y: productivity)`) and each layer is a call made on
// what stands before it (`.points(alpha: 0.3)`). The box is of the first call; its layers are
// the calls that follow it in the same statement, read by the engine's parser as every call
// is. A layer is put in, taken out or given other settings by a cut of the statement at its
// own place: what else follows the call (`.facet(region)`, `.labels(title: "Pay")`) stays as
// it is written.
import { writtenAt, type Call } from "./calls";
import { cut, type Box, type Change } from "./statement";

/** What a layer needs of the plot, and what of the plot's it does not go with. */
export interface LayerRule {
  /** The arguments of the plot a run refuses the layer without, unless the layer writes its own. */
  needs: string[];
  /** Those it refuses the layer with: a histogram has a `y` of its own. */
  without?: string[];
}

/** A layer as it is written after the call of a box. */
export interface Layer {
  name: string;
  /** What stands between its brackets: `alpha: 0.3`. */
  settings: string;
  /** The options it writes, by their names. */
  gives: string[];
  call: Call;
}

/** The calls that follow a box's call in its statement, each made on the one before it. */
function following(box: Box): Call[] {
  const found: Call[] = [];
  let last = box.call;
  for (;;) {
    const { from, to } = last;
    const next = box.reading.calls.find(
      (one) => one.receiver !== null && one.receiver.from === from && one.receiver.to === to,
    );
    if (next === undefined) return found;
    found.push(next);
    last = next;
  }
}

/** The layers written after a box's call, of those a box offers, in their order. */
export const layersOf = (box: Box, offered: readonly string[]): Layer[] =>
  following(box).flatMap((call) =>
    offered.includes(call.name)
      ? [
          {
            name: call.name,
            settings: writtenAt(box.reading, { from: call.open + 1, to: call.close }).trim(),
            gives: call.args.flatMap((one) =>
              one.kind === "option" && one.name !== null ? [one.name] : [],
            ),
            call,
          },
        ]
      : [],
  );

/** The text with a layer put in, on top of those there are. */
export function layerPut(box: Box, offered: readonly string[], name: string): Change {
  const { to } = layersOf(box, offered).at(-1)?.call ?? box.call;
  return cut(box, [{ from: to, to, put: `.${name}()` }]);
}

/** The text with a layer taken out, with its dot and whatever blanks stand before that. */
export function layerTaken(box: Box, layer: Layer): Change {
  const { receiver, to } = layer.call;
  return cut(box, [{ from: receiver?.to ?? layer.call.from, to, put: "" }]);
}

/** The text with other settings between the brackets of a layer. */
export const layerSet = (box: Box, layer: Layer, settings: string): Change =>
  cut(box, [{ from: layer.call.open + 1, to: layer.call.close, put: settings.trim() }]);
