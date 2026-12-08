<script lang="ts">
    import { appState } from "../AppState.svelte";

    const rigPlagroundPageState = $derived(appState.pageStates.find(p => p.id === "rig_playground"));
    const rigAnimatorPageState = $derived(appState.pageStates.find(p => p.id === "rig_animator"));
</script>

<svelte:head>
    <title>Dashboard</title>
</svelte:head>

<div class="page-body">
    <h1 class="header-text">Welcome</h1>
    <div class="horizontal-divider"></div>
    <div class="pages-bar">
        <a class="page-preview-container" href="/rig-tester">
            <img class="page-preview-image" src={rigPlagroundPageState?.page_preview} alt="Preview" />
            <div class="page-preview-info-container">
                <p class="page-preview-title">Rig Playground</p>
                <p class="page-preview-description">Current Rig: <br /> {rigPlagroundPageState?.loadedRig?.name}</p>
            </div>
        </a>

        <a class="page-preview-container" href="/rig-animator">
            <img class="page-preview-image" src={rigPlagroundPageState?.page_preview} alt="Preview" />
            <div class="page-preview-info-container">
                <p class="page-preview-title">Rig Animator</p>
                <p class="page-preview-description">Current Rig: <br /> {rigAnimatorPageState?.loadedRig?.name}</p>
            </div>
        </a>
    </div>
</div>

<style>
    .page-body {
        padding-left: 15px;
        padding-right: 15px;
    }

    .header-text {
        font-size: 3.5rem;
    }

    .pages-bar {
        display: flex;
        flex-direction: row;
        margin-top: 15px;
        gap: 15px;
    }

    .page-preview-container {
        display: flex;
        flex-direction: column;
        text-align: left;
        background-color: var(--bg-light);
        padding: 10px;
        border-radius: 8px;
        border: solid 1px var(--border-muted);
        width: 300px;
        height: auto;

        .page-preview-image {
            width: 100%;
            height: 160px;
        }

        .page-preview-info-container {
            display: flex;
            flex-direction: column;
            background-color: var(--bg);
            border-bottom-left-radius: 8px;
            border-bottom-right-radius: 8px;
            border-top: solid 1px var(--border);
            padding: 3px;
            padding-left: 5px;
            height: auto;

            .page-preview-description {
                text-overflow: ellipsis;
            }
        }
    }
</style>
