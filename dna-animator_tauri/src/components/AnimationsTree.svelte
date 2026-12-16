<script lang="ts">
    import downArrowIcon from "$lib/assets/down-arrow-icon-white.png";
    import * as DNARig from "../DNARig";
    import { appState } from "../AppState.svelte";

    interface ContextMenuOptions {
        options: {
            label: string;
            action: () => void;
        }[];
    }

    let { pageId }: { pageId: string } = $props();
    let pageState = $derived(
        appState.pageStates.find((ps) => ps.id === pageId),
    );
    let rigObject = $derived(pageState?.loadedRig);
    let selectedNode = $derived(pageState?.selectedNode);
    let showContextMenu = $state(false);
    let currentContextMenuOptions: ContextMenuOptions | null = $state(null);
    let expandedNodes = $derived(pageState?.expandedNodes);

    $effect(() => {
        const contextMenu = document.getElementById(
            "animations-tree-context-menu",
        );
        document.addEventListener("contextmenu", (e: MouseEvent) => {
            e.preventDefault();
            if (!rigObject) return;
            if (!(e.target instanceof HTMLElement)) {
                showContextMenu = false;
                return;
            }
            const target = e.target.closest(".context-target") as HTMLElement;
            if (!target) {
                showContextMenu = false;
                return;
            }

            function CreateNewGroup() {
                let newGroups = rigObject?.groups.filter((g) =>
                    g.id.includes("New_Group_"),
                );
                let numberToUse = 0;
                let highestNumberUsed = -1;
                newGroups?.forEach((group) => {
                    let groupNumber = Number.parseInt(group.id.split("_")[2]);
                    if (groupNumber > highestNumberUsed)
                        highestNumberUsed = groupNumber;
                });
                if (highestNumberUsed >= 0) numberToUse = highestNumberUsed + 1;
                let newGroup: DNARig.RigGroup =
                    DNARig.CreateDefaultRigGroup(numberToUse);

                rigObject?.layering_order.push({
                    type: DNARig.RigLayeringOrderNodeType.Group,
                    id: newGroup.id,
                });
                return newGroup;
            }

            function CreateNewAnimation(groupId: string) {
                if (!rigObject) return;
                let newAnimations = rigObject.animations.filter((el) =>
                    el.name.includes("New_Animation_"),
                );
                let numberToUse = 0;
                let highestNumberUsed = -1;
                if (newAnimations && newAnimations.length > 0) {
                    newAnimations.forEach((animation) => {
                        let animationNumber = Number.parseInt(
                            animation.name.split("_")[2],
                        );
                        if (animationNumber > highestNumberUsed)
                            highestNumberUsed = animationNumber;
                    });
                    numberToUse = highestNumberUsed + 1;
                }
                let newAnimation: DNARig.RigAnimation =
                    DNARig.CreateDefaultRigAnimation(numberToUse, groupId);
                return newAnimation;
            }

            if (target.classList.contains("group-node")) {
                let group = rigObject.animation_groups.find((g) => g.guid === target.id);
                if (!group || !rigObject) return;
                currentContextMenuOptions = {
                    options: [
                        {
                            label: "Add New Animation",
                            action: () => {
                                if (!rigObject) return;
                                let newAnimation = CreateNewAnimation(group.id);
                                if (!newAnimation) return;
                                rigObject.animations.push(newAnimation);
                            },
                        },
                        {
                            label: expandedNodes?.find(
                                (n) =>
                                    n.node_type ===
                                        DNARig.SelectedNodeType.Group &&
                                    n.node_guid === group.guid,
                            )
                                ? "Collapse Node"
                                : "Expand Node",
                            action: () => {
                                let exists = expandedNodes?.find(
                                    (n) =>
                                        n.node_type ===
                                            DNARig.SelectedNodeType.Group &&
                                        n.node_guid === group.guid,
                                );
                                if (exists) {
                                    expandedNodes
                                        ?.slice()
                                        .forEach((n, index) => {
                                            if (
                                                n.node_type ===
                                                    DNARig.SelectedNodeType
                                                        .Group &&
                                                n.node_guid === group.guid
                                            ) {
                                                expandedNodes?.splice(index, 1);
                                            }
                                        });
                                } else {
                                    expandedNodes?.push({
                                        node_type:
                                            DNARig.SelectedNodeType.Group,
                                        node_guid: group.guid,
                                    });
                                }
                            },
                        },
                        {
                            label: "Duplicate Group",
                            action: () => {
                                let clone: DNARig.RigGroup = JSON.parse(
                                    JSON.stringify(group),
                                );
                                clone.id = clone.id + "_Clone";
                                clone.guid = crypto.randomUUID();
                                rigObject.animation_groups.push(clone);
                                rigObject.animations.forEach((e) => {
                                    if (e.anim_group_id !== group.id) return;
                                    let animationClone: DNARig.RigAnimation =
                                        JSON.parse(JSON.stringify(e));
                                    animationClone.guid = crypto.randomUUID();
                                    animationClone.anim_group_id = clone.id;
                                    animationClone.name =
                                        clone.id + "_" + animationClone.name;
                                    rigObject.animations.push(animationClone);
                                });
                            },
                        },
                        {
                            label: "Delete Group",
                            action: () => {
                                if (!pageState || !rigObject) return;
                                rigObject.animations.slice().forEach((e) => {
                                    if (e.anim_group_id !== group.id) return;
                                    rigObject.animations.splice(
                                        rigObject.animations.findIndex(
                                            (e2) =>
                                                e2.name === e.name &&
                                                e2.anim_group_id === e.anim_group_id,
                                        ),
                                        1,
                                    );
                                });
                                rigObject.animation_groups.splice(
                                    rigObject.animation_groups.findIndex(
                                        (g) => g.id === group.id,
                                    ),
                                    1,
                                );
                            },
                        },
                    ],
                };
            } else if (target.classList.contains("animation-node")) {
                let animation = rigObject.animations.find(
                    (el) => el.guid === target.id,
                );
                if (!animation) return;
                currentContextMenuOptions = {
                    options: [
                        {
                            label: "Duplicate Animation",
                            action: () => {
                                if (!rigObject) return;
                                let clone = JSON.parse(
                                    JSON.stringify(animation),
                                );
                                clone.name = clone.name + "_Clone";
                                clone.guid = crypto.randomUUID();
                                rigObject.animations.push(clone);
                            },
                        },
                        {
                            label: "Delete Animation",
                            action: () => {
                                if (!pageState || !rigObject) return;
                                pageState.expandedNodes
                                    ?.slice()
                                    .forEach((node, nodeIndex) => {
                                        if (
                                            node.node_type ===
                                                DNARig.SelectedNodeType
                                                    .Element &&
                                            node.node_guid === animation.guid
                                        ) {
                                            pageState.expandedNodes?.splice(
                                                nodeIndex,
                                                1,
                                            );
                                        }
                                    });
                                rigObject.animations.splice(
                                    rigObject.animations.findIndex(
                                        (a) => a.guid === animation.guid,
                                    ),
                                    1,
                                );
                            },
                        },
                    ],
                };
            } else {
                console.log("Not a valid context target!");
                return;
            }

            showContextMenu = true;
            if (!contextMenu) {
                console.log("No context menu found");
                return;
            }
            contextMenu.style.left = e.x + "px";
            contextMenu.style.top = e.y + "px";
        });
    });
</script>

<div class="header">
    <h1>Animations Tree</h1>
</div>
{#if rigObject}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class="animations-tree-container"
        onclick={() => {
            appState.UpdatePageStateSelectedNode(pageId, null);
            appState.UpdatePageStateSelectedNodePhysicalPosition(pageId, null);
        }}
    >
        {#each pageState?.loadedRig?.animation_groups as group, groupIndex}
            {#if group && groupIndex != null}
                <div
                    class="rig-node first-node group-node context-target {selectedNode?.node_type ===
                        DNARig.SelectedNodeType.Group &&
                    selectedNode?.node_guid === group.guid
                        ? 'selected'
                        : ''}"
                    id={group.guid}
                >
                    <!--Group Element-->
                    <button
                        class="expand-button"
                        onclick={(e) => {
                            e.stopPropagation();
                            let exists = expandedNodes?.find(
                                (n) =>
                                    n.node_type ===
                                        DNARig.SelectedNodeType.Group &&
                                    n.node_guid === group.guid,
                            );
                            if (exists) {
                                expandedNodes?.slice().forEach((n, index) => {
                                    if (
                                        n.node_type ===
                                            DNARig.SelectedNodeType.Group &&
                                        n.node_guid === group.guid
                                    ) {
                                        expandedNodes?.splice(index, 1);
                                    }
                                });
                            } else {
                                expandedNodes?.push({
                                    node_type: DNARig.SelectedNodeType.Group,
                                    node_guid: group.guid,
                                });
                            }
                        }}
                    >
                        <img
                            class="expand-arrow-icon {expandedNodes?.find(
                                (n) =>
                                    n.node_type ===
                                        DNARig.SelectedNodeType.Group &&
                                    n.node_guid === group.guid,
                            )
                                ? 'expanded'
                                : ''}"
                            src={downArrowIcon}
                            alt="Expand/Collapse Arrow"
                        />
                    </button>
                    <button
                        class="rig-node-select-button"
                        onclick={(e) => {
                            e.stopPropagation();
                            console.log('click');
                            if (rigObject)
                                appState.UpdatePageStateSelectedNode(pageId, {
                                    node_type: DNARig.SelectedNodeType.Group,
                                    node_guid: group.guid,
                                });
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
                            class="lucide lucide-folder preview-icon"
                        >
                            <path
                                d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"
                            />
                        </svg>
                        {group.id}
                    </button>
                </div>
                {#if expandedNodes?.find((n) => n.node_type === DNARig.SelectedNodeType.Group && n.node_guid === group?.guid)}
                    <!--group is expanded, should loop through its elements-->
                    {#each rigObject.animations.filter((a) => a.anim_group_id === group?.id) as animation}
                        {console.log("Animation test")}
                        {#if animation}
                            <!--render animation node-->
                            {console.log("render animation", animation.name)}
                            {@render AnimationNode(animation, false)}
                        {/if}
                    {/each}
                {/if}
            {/if}
        {/each}
        {#each rigObject.animations as animation, animationIndex}
            {#if animation && animation.anim_group_id === ""}
                <!--render animation node-->
                {@render AnimationNode(animation, true)}
            {/if}
        {/each}
    </div>
{/if}

{#snippet AnimationNode(animation: DNARig.RigAnimation, firstNode: boolean)}
    <!--animation tree node-->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class="rig-node {firstNode
            ? 'first-node'
            : 'second-node'} animation-node context-target {selectedNode?.node_type ===
            DNARig.SelectedNodeType.Element &&
        selectedNode.node_guid === animation.guid
            ? 'selected'
            : ''}"
        id={animation.guid}
        data-group={animation.anim_group_id}
    >
        <button
            class="rig-node-select-button"
            onclick={(e) => {
                e.stopPropagation();
                console.log('click');
                if (rigObject)
                    appState.UpdatePageStateSelectedNode(pageId, {
                        node_type: DNARig.SelectedNodeType.Element,
                        node_guid: animation.guid,
                    });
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
                class="lucide lucide-circle-speed-lines preview-icon"
            >
                <path d="M6 12H2" /><path d="M7.338 17H4" /><path
                    d="M7.338 7H3.5"
                /><circle cx="16" cy="12" r="6" />
            </svg>
            {animation.name}
        </button>
    </div>
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
    class="context-menu-container {showContextMenu ? 'show' : ''}"
    aria-label="Close Context Menu"
    onclick={() => {
        showContextMenu = false;
    }}
>
    <ul class="context-menu" id="animations-tree-context-menu">
        {#each currentContextMenuOptions?.options as option}
            <li class="context-item">
                <button
                    class="context-item-button"
                    onclick={() => option.action()}
                >
                    {option.label}
                </button>
            </li>
        {/each}
    </ul>
</div>

<style>
    .header {
        width: 100%;
        display: flex;
        justify-content: center;
        align-items: center;
        background-color: var(--bg-dark);
        text-overflow: ellipsis;
        text-wrap: nowrap;
        user-select: none;
    }

    .animations-tree-container {
        display: flex;
        flex-direction: column;
        flex-wrap: nowrap;
        padding-left: 15px;
        padding-top: 5px;
        height: 100%;
        overflow: auto;
        scrollbar-color: var(--primary) transparent;
    }

    .rig-node {
        display: flex;
        align-items: center;
        gap: 10px;
        cursor: pointer;
        padding-left: 5px;
        text-wrap: nowrap;

        &:hover {
            background-color: var(--border-muted);
        }

        &.selected {
            outline-style: solid;
            outline-width: var(--outline-width);
            outline-color: var(--secondary);
        }

        .expand-button {
            cursor: pointer;
            padding: 5px;

            .expand-arrow-icon {
                min-width: 15px;
                width: 15px;
                min-height: 10px;
                height: 10px;
                transition: ease-out 0.06s;
                transform: rotate(-90deg);
                filter: var(--img-filter);

                &.expanded {
                    transform: none;
                }
            }
        }

        .rig-node-select-button {
            width: 100%;
            display: flex;
            gap: 10px;

            svg {
                stroke: var(--text);
            }
        }
    }

    .first-node {
        margin-left: 20px;
        margin-top: 3px;
    }

    .second-node {
        margin-left: 70px;
        margin-top: 3px;
    }

    .group-node {
        height: 23px;
    }

    .context-menu-container {
        position: fixed;
        min-width: 100vw;
        min-height: 100vh;
        display: none;
        z-index: 3;

        &.show {
            display: block;
            top: 0;
            left: 0;
        }

        .context-menu {
            position: fixed;
            z-index: 3;
            display: flex;
            flex-direction: column;
            width: 200px;
            padding: 10px;
            border-radius: 12px;
            background-color: var(--secondary);

            li {
                padding-left: 5px;
                position: relative;
                z-index: 4 !important;
                cursor: pointer;
                color: var(--text);
                &:hover {
                    backdrop-filter: brightness(0.9);
                    border-radius: 8px;
                }
            }
        }
    }
</style>
