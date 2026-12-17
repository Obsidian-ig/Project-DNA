<script lang="ts">
    import { WaitUntilUserDoneTyping } from "$lib/Util/Debounce";
    import { appState } from "../AppState.svelte";
    import { SelectedNodeType } from "../DNARig";

    let { pageId }: { pageId: string } = $props();
    let pageState = $derived(
        appState.pageStates.find((ps) => ps.id === pageId),
    );
    let rigObject = $derived(pageState?.loadedRig);
    let selectedNode = $derived(pageState?.selectedNode);
    let animation = $derived(
        rigObject?.animations.find(
            (a) =>
                selectedNode?.node_type === SelectedNodeType.Element &&
                selectedNode.node_guid === a.guid,
        ),
    );
    let animationNameErrorText = $state("");

    /*ANIMATION STATES*/
    let animationPlaying = $state(false);
    let animationLooping = $state(false);
    let currentTimestamp = $state(234); //in MS

    const handleAnimationNameInput = WaitUntilUserDoneTyping((e) => {
        e.target.value = e.target.value.trim();
        animationNameErrorText = "";
        if (!e.target.value) {
            animationNameErrorText = "Animation names cannot be empty!";
            return;
        }
        if (!rigObject) {
            console.error("rigObject is null!");
            return;
        }
        if (
            rigObject.animations.find(
                (a) => a.name === e.target.value && a.guid !== animation?.guid,
            )
        ) {
            animationNameErrorText = "Animation names cannot match!";
            return;
        }
        if (!animation) {
            console.error("Animation is null!");
            return;
        }
        animation.name = e.target.value;
    });

    $effect(() => {
        let placeholder = $state.snapshot(animation);

        animationNameErrorText = ""; //force the error text to reset
    });

    /*
    
    -the rig node tracks and the tracks on the timeline need to be aligned and scroll with each other.
    -the rig node tracks panel needs to be resizable horizontally
    -The timeline needs to be scrollable horizontally so you can scroll through the whole animation.

    */
</script>

<div class="animation-timeline-panel">
    <div class="timeline-header-container">
        <!--This should have most of the tools. Such as the playback controls, animation name and group, and other settings-->
        <div class="animation-info-container">
            <input
                type="text"
                class="animation-name-input"
                placeholder="Animation_Name"
                value={animation?.name}
                oninput={handleAnimationNameInput}
            />
            <p class="animation-name-error-text">{animationNameErrorText}</p>
        </div>
        <div class="timeline-controls-container">
            <!--play/pause, back to beginning, loop, duration-->
            <button
                class="timeline-controls-button"
                aria-label="Back To Beginning"
                onclick={() => {}}
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#ffffff"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="lucide lucide-chevrons-left preview-icon"
                >
                    <path d="m11 17-5-5 5-5" /><path d="m18 17-5-5 5-5" />
                </svg>
            </button>

            <button class="timeline-controls-button" aria-label="Previous Keyframe" onclick={() => {

            }}>
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#ffffff"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="lucide lucide-arrow-right-from-line preview-icon"
                    style="transform: scaleX(-1);"
                >
                    <path d="M3 5v14" /><path d="M21 12H7" /><path
                        d="m15 18 6-6-6-6"
                    />
                </svg>
            </button>

            <button
                class="timeline-controls-button"
                aria-label="Play/Pause Animation"
                onclick={() => {}}
            >
                {#if animationPlaying}
                    <!--Pause Icon-->
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#ffffff"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        class="lucide lucide-pause preview-icon"
                    >
                        <rect x="14" y="3" width="5" height="18" rx="1" /><rect
                            x="5"
                            y="3"
                            width="5"
                            height="18"
                            rx="1"
                        />
                    </svg>
                {:else}
                    <!--Play Icon-->
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#ffffff"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        class="lucide lucide-play preview-icon"
                    >
                        <path
                            d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"
                        />
                    </svg>
                {/if}
            </button>
            <button
                class="timeline-controls-button"
                aria-label="Goto Next Keyframe"
                onclick={() => {}}
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#ffffff"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="lucide lucide-arrow-right-from-line preview-icon"
                >
                    <path d="M3 5v14" /><path d="M21 12H7" /><path
                        d="m15 18 6-6-6-6"
                    />
                </svg>
            </button>
            <button
                class="timeline-controls-button {animationLooping
                    ? 'toggle-active'
                    : ''}"
                aria-label="Toggle Animation Loop"
                onclick={() => {
                    animationLooping = !animationLooping;
                    console.log(animationLooping);
                }}
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#ffffff"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="lucide lucide-repeat preview-icon"
                >
                    <path d="m17 2 4 4-4 4" /><path
                        d="M3 11v-1a4 4 0 0 1 4-4h14"
                    /><path d="m7 22-4-4 4-4" /><path
                        d="M21 13v1a4 4 0 0 1-4 4H3"
                    />
                </svg>
            </button>
            <div class="timestamp-duration-info-container">
                <!--Contains the current timestamp/song duration-->
                <input
                    type="text"
                    class="timestamp-info-input"
                    placeholder="0ms"
                    value={currentTimestamp + "ms"}
                />
                <strong class="timestamp-info-divider">/</strong>
                <input
                    type="text"
                    class="timestamp-info-input"
                    placeholder="0ms"
                    value={(animation?.duration_ms ?? 0) + "ms"}
                />
            </div>
        </div>
        <div class="misc-controls-container">
            <!--Contains the add keyframe and kebab menu buttons-->
            <button
                class="timeline-controls-button"
                aria-label="Add Keyframe"
                onclick={() => {}}
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#ffffff"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="lucide lucide-diamond-plus preview-icon"
                >
                    <path d="M12 8v8" /><path
                        d="M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41L13.7 2.71a2.41 2.41 0 0 0-3.41 0z"
                    /><path d="M8 12h8" />
                </svg>
            </button>
            <button
                class="timeline-controls-button"
                aria-label="Timeine and Animation Options"
                onclick={() => {}}
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#ffffff"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="lucide lucide-ellipsis preview-icon"
                >
                    <circle cx="12" cy="12" r="1" /><circle
                        cx="19"
                        cy="12"
                        r="1"
                    /><circle cx="5" cy="12" r="1" />
                </svg>
            </button>
        </div>
    </div>
    <div class="timeline-tracks-container">
        <!--This should hold the tracks/rig node tracks, and the actual timeline and keyframes-->
        <div class="rig-node-tracks-container">
            <!--On the very left-->
        </div>
        <div class="timeline-container">
            <!--To the right of the rig node tracks container-->
            <div class="timestamps-header-container">
                <!--Header type thing-->
            </div>
            <div class="tracks-container">
                <!--Where the actual keyframes and tracks live.-->
            </div>
        </div>
    </div>
</div>

<style>
    .animation-timeline-panel {
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
    }

    .timeline-header-container {
        display: flex;
        flex-direction: row;
        width: 100%;
        min-height: 30px;
        height: 50px;
        padding-left: 10px;
        padding-right: 10px;
        background-color: var(--bg);
        align-items: center;

        .animation-info-container {
            width: 15%;
            min-width: 100px;
            .animation-name-input {
                color: var(--text);
                border-bottom: solid 1px var(--border);
                padding: 0;
                font-size: 0.9rem;
                padding-left: 5px;
                width: 100%;
            }

            .animation-name-error-text {
                color: red;
                font-size: 0.8rem;
            }
        }

        .timeline-controls-container {
            display: flex;
            gap: 25px;
            margin-left: 25%;

            .timestamp-duration-info-container {
                display: flex;
                gap: 5px;

                .timestamp-info-input {
                    padding: 0;
                    margin: 0;
                    field-sizing: content;
                    border-bottom: solid 1px var(--border-muted);
                }
            }
        }

        .misc-controls-container {
            display: flex;
            margin-left: auto;
            gap: 20px;
        }

        .timeline-controls-button {
            cursor: pointer;

            svg {
                stroke: var(--text-muted);
            }

            &:hover {
                svg {
                    stroke: var(--text);
                }
            }

            &:active {
                transform: scale(0.9);
            }

            &.toggle-active svg {
                stroke: var(--secondary);
            }
        }
    }

    .timeline-tracks-container {
        display: flex;
        flex-direction: row;
        width: 100%;
        height: 100%;
    }

    .rig-node-tracks-container {
        display: flex;
        flex-direction: column;
        width: 40%;
        height: 100%;

        background-color: var(--bg-light);
    }

    .timeline-container {
        display: flex;
        flex-direction: column;
        width: 60%;
        height: 100%;
    }

    .timestamps-header-container {
        display: flex;
        flex-direction: row;
        width: 100%;
        min-height: 30px;
        height: 40px;

        background-color: var(--bg-dark);
    }

    .tracks-container {
        display: flex;
        flex-direction: row;
        width: 100%;
        height: 100%;

        background-color: var(--bg);
    }
</style>
