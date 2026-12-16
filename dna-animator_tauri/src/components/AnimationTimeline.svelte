<script lang="ts">
    import { appState } from "../AppState.svelte";

    let { pageId }: { pageId: string } = $props();
    let pageState = $derived(
        appState.pageStates.find((ps) => ps.id === pageId),
    );
    let rigObject = $derived(pageState?.loadedRig);
    let selectedNode = $derived(pageState?.selectedNode);
</script>

<div class="animation-timeline-panel">
    <div class="timeline-header-container">
        <!--This should have most of the tools. Such as the playback controls, animation name and group, and other settings-->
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

        background-color: green;
    }
    
    .timeline-tracks-container {
        display: flex;
        flex-direction: row;
        width: 100%;
        height: 100%;

        background-color: orange;
    }

    .rig-node-tracks-container {
        display: flex;
        flex-direction: column;
        width: 40%;
        height: 100%;

        background-color: blue;
    }

    .timeline-container {
        display: flex;
        flex-direction: column;
        width: 60%;
        height: 100%;

        background-color: teal;
    }

    .timestamps-header-container {
        display: flex;
        flex-direction: row;
        width: 100%;
        min-height: 30px;
        height: 40px;

        background-color: yellow;
    }

    .tracks-container {
        display: flex;
        flex-direction: row;
        width: 100%;
        height: 100%;

        background-color: mediumorchid;
    }

</style>