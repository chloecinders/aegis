import { For, Show } from "solid-js";

import { CLAUSES, RESPONSE } from "../grammar.ts";
import { useEditor } from "../state/editor.tsx";
import { ClauseDetail } from "./ClauseDetail.tsx";

export function Stubs() {
    const { session, editing, managed } = useEditor();

    const clause = () => CLAUSES.find((c) => c.keyword === editing.vocab());

    function append(stub: string) {
        const draft = editing.draft();

        editing.setDraft(draft + (!draft || draft.endsWith("\n") ? "" : "\n") + stub);
        session.say(null);
        editing.check();
    }

    return (
        <div class="editor__col">
            <Show
                when={managed.open()?.mode}
                fallback={
                    <>
                        <div class="colhead colhead--grey">
                            <span>Not Subscribed</span>
                        </div>

                        <div class="hint">Subscribe to set a response</div>
                    </>
                }>
                <Show
                    when={clause()}
                    fallback={
                        <>
                            <div class="colhead colhead--grey">
                                <span>Response</span>
                            </div>

                            <div class="vocab">
                                <For each={RESPONSE}>
                                    {(clause) => (
                                        <button class="vocab__item" onClick={() => append(clause.stub)}>
                                            <span class="vocab__key">{clause.keyword}</span>
                                            <span class="vocab__takes">{clause.takes}</span>
                                        </button>
                                    )}
                                </For>
                            </div>
                        </>
                    }
                >
                    {(picked) => <ClauseDetail clause={picked()} back="Response Clauses" />}
                </Show>
            </Show>
        </div>
    );
}
