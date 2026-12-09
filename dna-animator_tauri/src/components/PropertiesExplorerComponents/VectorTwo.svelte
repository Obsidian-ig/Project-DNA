<script lang="ts">
	import type { RigVector2 } from "../../DNARig";

	let { label, value = $bindable(), tooltip = null, minX, minY, maxX, maxY }: { label: string; value: RigVector2, tooltip?: string | null, minX?: number, minY?: number, maxX?: number, maxY?: number } = $props();
</script>

<div class="vectortwo-property" title={(tooltip ? tooltip : "")}>
	<span class="header">
		<p class="label">{label}</p>
	</span>
	<div class="xy-inputs-container">
        <div class="input-container">
            <p class="input-label">X:</p>
            <input type="number" class="vectortwo-input" value={value.x} title="X Value" min={minX} max={maxX} oninput={(e) => {
                if (!e.currentTarget.value) return;
                if (minX != null && parseInt(e.currentTarget.value) < minX) {
                    e.currentTarget.value = minX.toString();
                }
                if (maxX != null && parseInt(e.currentTarget.value) > maxX) {
                    e.currentTarget.value = maxX.toString();
                }
                value.x = parseInt(e.currentTarget.value);
            }} />
        </div>
        <div class="input-container">
            <p class="input-label">Y:</p>
            <input type="number" class="vectortwo-input" value={value.y} title="Y Value" min={minY} max={maxY} oninput={(e) => {
                if (!e.currentTarget.value) return;
                if (minY != null && parseInt(e.currentTarget.value) < minY) {
                    e.currentTarget.value = minY.toString();
                }
                if (maxY != null && parseInt(e.currentTarget.value) > maxY) {
                    e.currentTarget.value = maxY.toString();
                }
                value.y = parseInt(e.currentTarget.value);
            }} />
        </div>
    </div>
</div>

<style>
	.vectortwo-property {
		background-color: var(--bg-light);
		padding: 5px;
		border-radius: 5px;
		border: solid 1px var(--border);
		position: relative;
		width: 100%;
        min-width: fit-content;
        text-wrap: nowrap;
		display: flex;
        flex-wrap: nowrap;
		flex-direction: column;
        align-items: center;
	}

	.header {
        display: flex;
        width: 95%;
        border-bottom: solid 1px var(--border-muted);
        border-radius: 1px;

		.label {
			color: var(--text);
			user-select: none;
            min-width: fit-content;

		}
	}

    .xy-inputs-container {
        display: flex;
        gap: 15px;
        min-width: 0;
        width: 100%;
    }

    .input-container {
        display: flex;
        align-items: center;
        min-width: 0;
        width: 100%;

        .input-label {
            border: solid 1px var(--border);
            height: 80%;
            border-right: none;
            margin-top: 5px;
            border-top-left-radius: 8px;
            border-bottom-left-radius: 8px;
            padding-left: 5px;
            padding-right: 5px;
            border-right: solid 1px var(--border-muted);
        }
    }

    .vectortwo-input {
        min-width: 0;
        width: 60px;
        flex: 1 1 0px;
        height: 80%;
        margin-top: 5px;
        padding: 2px;
        padding-left: 5px;
        border-radius: 8px;
        border-top-left-radius: 0;
        border-bottom-left-radius: 0;
        border: solid 1px var(--border);
        border-left: none;
        border-color: var(--border);
        box-shadow: none;
        background-color: transparent;

        &:active,
        &:focus {
            border-color: var(--secondary);
        }
    }
</style>
