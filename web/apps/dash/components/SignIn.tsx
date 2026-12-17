import { signIn } from "../api.ts";

export function SignIn() {
    return (
        <>
            <div class="band">
                <div />
                <div>
                    <h1 class="band__title">Dashboard</h1>
                </div>
            </div>

            <div class="signin">
                <a class="dashboard__button" href={signIn()}>
                    Sign in with Discord
                </a>
            </div>
        </>
    );
}
