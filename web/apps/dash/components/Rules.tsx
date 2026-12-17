import { A } from "@solidjs/router";
import { For, Show, createResource } from "solid-js";

import type { Offered, Saved } from "../api.ts";
import { API, ask } from "../api.ts";
import { editor, useGuild } from "./Guild.tsx";
import { Explain, Note } from "./Note.tsx";

export function Rules() {
    const guild = useGuild();
    const [guildCtx] = createResource(
        () => guild().id,
        (id) => ask<Saved[]>(API.rules(id)),
    );
    const [shared] = createResource(
        () => guild().id,
        (id) => ask<Offered[]>(API.managed_rules(id)),
    );

    const offers = () => {
        const answer = shared();

        return answer && !answer.error ? answer.value : [];
    };

    const taken = () => offers().filter((one) => one.mode);
    const managedAt = () => editor(guild().id) + "?managed=" + encodeURIComponent(offers()[0].id);

    return (
        <Show when={guildCtx()}>
            {(answer) => (
                <Show when={!answer().error} fallback={<Explain error={answer().error} />}>
                    <Show
                        when={answer().value.length}
                        fallback={
                            <Show
                                when={!taken().length}
                                fallback={
                                    <Note headline="No Rules Found">
                                        <p class="note__body">
                                            <A class="dashboard__button" href={editor(guild().id)}>
                                                Open the Editor
                                            </A>
                                        </p>
                                    </Note>
                                }>
                                <Note headline="No Rules Found">
                                    <p class="note__body">
                                        <A class="dashboard__button" href={editor(guild().id)}>
                                            Create a Rule
                                        </A>
                                    </p>
                                </Note>
                            </Show>
                        }>
                        <div class="section">
                            <span>Rules</span>
                            <Show when={offers().length}>
                                <A class="section__link" href={managedAt()}>
                                    Managed Rules
                                </A>
                            </Show>
                        </div>

                        <div class="rules">
                            <div class="rules__head">
                                <span>Name</span>
                                <span>Mode</span>
                            </div>

                            <For each={answer().value}>
                                {(rule) => {
                                    const at = editor(guild().id) + "?rule=" + encodeURIComponent(rule.id);

                                    return (
                                        <A class="rules__row" href={at}>
                                            <span class="rules__name">{rule.name}</span>
                                            <span class={"pill pill--" + rule.mode}>{rule.mode[0].toUpperCase() + rule.mode.slice(1)}</span>
                                        </A>
                                    );
                                }}
                            </For>
                        </div>
                    </Show>
                </Show>
            )}
        </Show>
    );
}
