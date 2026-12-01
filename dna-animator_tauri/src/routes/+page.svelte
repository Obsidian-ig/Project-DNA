<script lang="ts">
    import { appState } from "../AppState.svelte";
</script>

<svelte:head>
    <title>Dashboard</title>
</svelte:head>

<div class="page-body">
    <h1 class="header-text">Welcome</h1>
    <a href="/rig-tester">Go To Rig Tester</a>
</div>

<style>
    .page-body {
        padding-left: 5px;
        padding-right: 5px;
    }

    .header-text {
        font-size: 3.5rem;
    }
</style>
