import { For, Show } from "solid-js";

import { showDuration } from "../duration.ts";
import type { Step } from "../evaluate.ts";
import { punishmentCount } from "../evaluate.ts";
import { KEPT, PERMISSIONS, SOURCES } from "../grammar.ts";
import { useEditor } from "../state/editor.tsx";

function Derived() {
    const { preview } = useEditor();

    const shown = (): [string, string | number][] => {
        const observed = preview.observed();

        return [
            ["Mentions", observed.mentions],
            ["Links", observed.links],
            ["Invites", observed.invites],
            ["Attachments", observed.attachments],
            ["Animated", observed.animated],
            ["Age", showDuration(observed.age)],
            ["Punishments", punishmentCount(observed.record, "punishments")],
        ];
    };

    return (
        <div class="derived">
            <For each={shown()}>
                {([label, value]) => (
                    <span class="derived__item">
                        {label} <b class="derived__value">{value}</b>
                    </span>
                )}
            </For>
        </div>
    );
}

function Trace() {
    const { editing, rules } = useEditor();

    const trace = () => editing.result().trace;
    const hit = () => trace().filter((t) => t.state === "hit").length;

    const mark = (state: Step["state"]) => (state === "hit" ? "✓" : state === "stop" ? "x" : "–");

    return (
        <>
            <div class="colhead colhead--grey">
                <span>Trace</span>
                <span>
                    <Show when={rules.open() && trace().length}>
                        {(editing.result().matched ? "Match" : "No Match") + " · " + hit() + " / " + trace().length}
                    </Show>
                </span>
            </div>

            <div class="trace">
                <Show when={rules.open()} fallback={<div class="trace__none">No rule open</div>}>
                    <Show when={trace().length} fallback={<div class="trace__none">No clauses</div>}>
                        <For each={trace()}>
                            {(t) => (
                                <div class={"trace__row trace__row--" + t.state}>
                                    <span class="trace__mark">{mark(t.state)}</span>
                                    <span class="trace__what">{t.what}</span>
                                    <span class="trace__value">{t.val}</span>
                                </div>
                            )}
                        </For>
                    </Show>
                </Show>
            </div>
        </>
    );
}

export function Preview() {
    const { session, preview } = useEditor();

    const channels = () => {
        const found = session.view()?.channels ?? [];

        return found.length
            ? found.map((one) => ({ id: one.id, label: "#" + one.name }))
            : [{ id: "0", label: "No Channels Found" }];
    };

    return (
        <div class="preview">
            <div class="preview__side">
                <div class="colhead colhead--teal">
                    <span>Sample</span>
                </div>

                <div class="pad">
                    <textarea
                        class="preview__sample"
                        spellcheck={false}
                        disabled={preview.source() === "join"}
                        value={preview.sample()}
                        onInput={(e) => preview.setSample(e.currentTarget.value)}
                    />

                    <span class="preview__label">Source</span>

                    <div class="chips">
                        <For each={SOURCES}>
                            {(source) => (
                                <button
                                    class={[
                                        "chips__chip",
                                        preview.source() === source ? "chips__chip--on" : "",
                                        preview.source() === source && source === "join" ? "chips__chip--warn" : "",
                                    ]
                                        .filter(Boolean)
                                        .join(" ")}
                                    onClick={() => preview.setSource(source)}
                                >
                                    {source}
                                </button>
                            )}
                        </For>
                    </div>

                    <span class="preview__label">Author and Message</span>

                    <div class="fields">
                        <div class="fields__field">
                            <label class="fields__label" for="age">Account Age</label>
                            <select
                                class="fields__select"
                                id="age"
                                value={preview.age()}
                                onChange={(e) => preview.setAge(e.currentTarget.value)}
                            >
                                <For
                                    each={[
                                        ["3d", "3 Days"],
                                        ["7d", "7 Days"],
                                        ["30d", "30 Days"],
                                        ["1y", "1 Year"],
                                    ]}
                                >
                                    {([value, label]) => <option value={value}>{label}</option>}
                                </For>
                            </select>
                        </div>

                        <div class="fields__field">
                            <label class="fields__label" for="atts">Attachments</label>
                            <input
                                class="fields__input"
                                id="atts"
                                type="number"
                                min="0"
                                max="10"
                                value={preview.atts()}
                                onInput={(e) => preview.setAtts(e.currentTarget.value)}
                            />
                        </div>

                        <div class="fields__field">
                            <label class="fields__label" for="animated">Animated</label>
                            <input
                                class="fields__input"
                                id="animated"
                                type="number"
                                min="0"
                                max="10"
                                value={preview.animated()}
                                onInput={(e) => preview.setAnimated(e.currentTarget.value)}
                            />
                        </div>

                        <div class="fields__field">
                            <label class="fields__label" for="roles">Role</label>
                            <select
                                class="fields__select"
                                id="roles"
                                value={preview.role()}
                                onChange={(e) => preview.setRole(e.currentTarget.value)}
                            >
                                <option value="none">None</option>
                                <For each={session.view()?.roles ?? []}>
                                    {(role) => <option value={role.id}>{role.name}</option>}
                                </For>
                            </select>
                        </div>

                        <div class="fields__field">
                            <label class="fields__label" for="perm">Permission</label>
                            <select
                                class="fields__select"
                                id="perm"
                                value={preview.permission()}
                                onChange={(e) => preview.setPermission(e.currentTarget.value)}>
                                <option value="none">None</option>
                                <For each={PERMISSIONS}>{(permission) => <option value={permission}>{permission}</option>}</For>
                            </select>
                        </div>

                        <div class="fields__field">
                            <label class="fields__label" for="chan">Channel</label>
                            <select
                                class="fields__select"
                                id="chan"
                                value={preview.channel()}
                                onChange={(e) => preview.setChannel(e.currentTarget.value)}
                            >
                                <For each={channels()}>{(channel) => <option value={channel.id}>{channel.label}</option>}</For>
                            </select>
                        </div>
                    </div>

                    <span class="preview__label">Log Counts Within the Rule Window</span>

                    <div class="fields">
                        <For each={KEPT}>
                            {(measure) => (
                                <div class="fields__field">
                                    <label class="fields__label" for={measure}>{measure[0].toUpperCase() + measure.slice(1)}</label>
                                    <input
                                        class="fields__input"
                                        id={measure}
                                        type="number"
                                        min="0"
                                        max="99"
                                        value={preview.filed()[measure]}
                                        onInput={(e) => preview.file(measure, e.currentTarget.value)}
                                    />
                                </div>
                            )}
                        </For>
                    </div>

                    <Derived />
                </div>

                <Trace />
            </div>
        </div>
    );
}
