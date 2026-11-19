<script lang="ts">
	import { appState, type Change } from '../AppState.svelte';
	import {
		AreNodeFrameDetailsEqual,
		SelectedNodeType,
		RigPointInterpolationTypeEnum,
		RigLayeringOrderNodeType,

		RigPointInterpolationType,

		RigObjectParameters,
		type SelectedNode

	} from '../DNARig';
	import GroupEditor from './PropertiesExplorerComponents/GroupEditor.svelte';
	import Boolean from './PropertiesExplorerComponents/Boolean.svelte';
	import Color from './PropertiesExplorerComponents/Color.svelte';
	import Enum from './PropertiesExplorerComponents/Enum.svelte';
	import EnumEditor from './PropertiesExplorerComponents/EnumEditor.svelte';
	import Group from './PropertiesExplorerComponents/Group.svelte';
	import Number from './PropertiesExplorerComponents/Number.svelte';
	import Section from './PropertiesExplorerComponents/Section.svelte';
	import Text from './PropertiesExplorerComponents/Text.svelte';
	import VectorTwo from './PropertiesExplorerComponents/VectorTwo.svelte';

	let {pageId, showLiveTransforms}:{pageId: string, showLiveTransforms: boolean} = $props();
	let pageState = $derived(appState.pageStates.find(ps => ps.id === pageId));
	let rigObject = $derived(pageState?.loadedRig);
	let selectedNode = $derived(pageState?.selectedNode);
	let expandedNodes = $derived(pageState?.expandedNodes);
	let nodeExpanded = $state(false);
	let nameErrors: string[] = $state([]);
	let versionErrors: string[] = $state([]);
	let structureErrors: string[] = $state([]);

	function sameSelectedNode(a: SelectedNode | null | undefined, b: SelectedNode | null | undefined) {
		return !!a && !!b && AreNodeFrameDetailsEqual(a, b);
	}

	$effect(() => {
		nodeExpanded = expandedNodes?.some((n) => sameSelectedNode(n, selectedNode)) ?? false;
	});
	$effect(() => {
		let expandedNodeExists = expandedNodes?.some((n) => sameSelectedNode(n, selectedNode));
		if (!nodeExpanded && expandedNodeExists) {
			expandedNodes?.slice().forEach((n, index) => {
				if (sameSelectedNode(n, selectedNode)) {
					expandedNodes?.splice(index, 1);
				}
			});
		}
		if (nodeExpanded && !expandedNodeExists && selectedNode) {
			expandedNodes?.push(selectedNode);
		}
	});
</script>

<div class="header">
	<h1>Properties Explorer</h1>
</div>
<div class="props-container">
	{#if pageState && rigObject}
		{#if selectedNode?.node_type === SelectedNodeType.Root}
			<!--Root Node-->
			<Text
				label="Rig Name"
				valueToShow={rigObject.name}
				onValueChanged={(value: string) => {
					if (value.length <= 0) {
						if (!nameErrors.includes('Rig Name Cannot Be Empty!'))
							nameErrors.push('Rig Name Cannot Be Empty!');
						return;
					}
					if (nameErrors.includes('Rig Name Cannot Be Empty!')) nameErrors.pop();
					let change: Change = {
						node_id: rigObject.name,
						node_type: SelectedNodeType.Root,
						changed_property: RigObjectParameters.name,
						new_value: value,
						old_value: rigObject.name
					};
					rigObject.name = value;
					appState.AddChangeToPageStateHistory(pageId, change);
				}}
				currentErrors={nameErrors}
			/>
			<Text label="Rig Author" valueToShow={rigObject.author} onValueChanged={(value: string) => {
				rigObject.author = value;
			}} currentErrors={[]} />
			<Text label="Rig Author Link" valueToShow={rigObject.author_link} onValueChanged={(value: string) => {
				rigObject.author_link = value;
			}} currentErrors={[]} />
			<Text
				label="Rig Version"
				valueToShow={rigObject.rig_version}
				onValueChanged={(value: string) => {
					if (value.length <= 0) return;
					rigObject.rig_version = value;
				}}
				currentErrors={versionErrors}
			/>
			<Text
				label="Rig Structure Version"
				valueToShow={rigObject.rig_structure_version}
				onValueChanged={(value: string) => {
					if (value.length <= 0) return;
					rigObject.rig_structure_version = value;
				}}
				currentErrors={structureErrors}
			/>
			<Boolean label="Node Expanded" bind:value={nodeExpanded} />
			<Boolean
				label="Disable All Debug Options"
				bind:value={pageState.disableAllDebugOptions}
			/>
			<Boolean label="Hide All Elements" bind:value={pageState.hideAllElements} />
			<Boolean label="Hide All Groups" bind:value={pageState.hideAllGroups} />
			<Boolean
					label="Debug: Show Position Point"
					bind:value={rigObject.show_position_point}
				/>
				<Color label="Position Point Color" bind:value={rigObject.position_point_color} />
				<Number label="Position Point Radius" bind:value={rigObject.position_point_radius} />
			<Section label="Base Offsets">
				<VectorTwo label="Starting Position" bind:value={rigObject.offsets.position} />
				<Number label="Starting Rotation" bind:value={rigObject.offsets.rotation} />
				<VectorTwo label="Starting Scale" bind:value={rigObject.offsets.scale} />
				<Number label="Starting Rotation Two" bind:value={rigObject.offsets.rotation_two} />
			</Section>
			{#if showLiveTransforms}
			<Section label="Rig Transforms">
				<VectorTwo label="Position" bind:value={rigObject.transforms.position} />
				<Number label="Rotation" bind:value={rigObject.transforms.rotation} />
				<VectorTwo label="Scale" bind:value={rigObject.transforms.scale} />
			</Section>
			{/if}
			<Section label="Rig Groups">
				<GroupEditor bind:value={rigObject.groups} />
			</Section>
			<Section label="Rig State Enum">
				<EnumEditor value={rigObject.state_enum} />
			</Section>
		{:else if selectedNode?.node_type === SelectedNodeType.Group}
			{let currentGroup = $derived(
				selectedNode && selectedNode.node_type === SelectedNodeType.Group
					? rigObject.groups.find((group) => group.guid === selectedNode.node_guid)
					: null
			)}
			{#if currentGroup}
				<Text
					label="Group ID"
					valueToShow={currentGroup.id}
					onValueChanged={(value: string) => {
						const nameAlreadyInUseErrorText = 'A Group With That ID Already Exists!';
						const nameEmpyErrorText = 'Group Names Cannot Be Empty!';
						if (!rigObject) return;
						if (value.length <= 0) {
							if (!nameErrors.includes(nameEmpyErrorText)) nameErrors.push(nameEmpyErrorText);
							return;
						}
						if (nameErrors.includes(nameEmpyErrorText))
							nameErrors.splice(
								nameErrors.findIndex((e) => e === nameEmpyErrorText),
								1
							);
						//if (currentGroup.id === value) return;
						if (rigObject.groups.some((g) => g.id === value) && currentGroup.id != value) {
							console.log('Value: ' + value + ', Group: ' + currentGroup.id);
							if (!nameErrors.includes(nameAlreadyInUseErrorText))
								nameErrors.push(nameAlreadyInUseErrorText);
							return;
						}
						if (nameErrors.includes(nameAlreadyInUseErrorText))
							nameErrors.splice(
								nameErrors.findIndex((e) => e === nameAlreadyInUseErrorText),
								1
							);
						let layerNode = rigObject.layering_order.find(
							(n) => n.id === currentGroup.id && n.type === RigLayeringOrderNodeType.Group
						);
						if (layerNode) layerNode.id = value;
						rigObject.elements.forEach((element) => {
							if (element.group_id === currentGroup.id) element.group_id = value;
						});
						currentGroup.id = value;
					}}
					currentErrors={nameErrors}
				/>
				<Boolean label="Node Expanded" bind:value={nodeExpanded} />
				<Boolean label="Group Visible" bind:value={currentGroup.visible} />

				<Boolean
					label="Debug: Show Position Point"
					bind:value={currentGroup.show_position_point}
				/>
				<Color label="Position Point Color" bind:value={currentGroup.position_point_color} />
				<Number label="Position Point Radius" bind:value={currentGroup.position_point_radius} />
				<Boolean label="Debug: Show Origin Point" bind:value={currentGroup.show_origin_point} />
				<Color label="Origin Point Color" bind:value={currentGroup.origin_point_color} />
				<Number label="Origin Point Radius" bind:value={currentGroup.origin_point_radius} />

				<Section label="Offsets">
					<VectorTwo label="Position" bind:value={currentGroup.offsets.position} />
					<Number label="Rotation" bind:value={currentGroup.offsets.rotation} />
					<VectorTwo label="Scale" bind:value={currentGroup.offsets.scale} />
					<Number label="Rotation Two" bind:value={currentGroup.offsets.rotation_two} />
					<VectorTwo label="Transform Origin" bind:value={currentGroup.offsets.transform_origin} />
				</Section>
				{#if showLiveTransforms}
				<Section label="Transforms">
					<VectorTwo label="Position" bind:value={currentGroup.transforms.position} />
					<Number label="Rotation" bind:value={currentGroup.transforms.rotation} />
					<VectorTwo label="Scale" bind:value={currentGroup.transforms.scale} />
					<Number label="Rotation Two" bind:value={currentGroup.transforms.rotation_two} />
				</Section>
				{/if}
			{/if}
		{:else if selectedNode?.node_type === SelectedNodeType.Element}
			<!--Element/Shape Node-->
			{let currentElement = $derived(
				selectedNode && selectedNode.node_type === SelectedNodeType.Element
					? rigObject.elements.find((element) => element.guid === selectedNode.node_guid)
					: null
			)}
			{#if currentElement}
				<Text
					label="Element Name"
					valueToShow={currentElement.name}
					onValueChanged={(value: string) => {
						const nameAlreadyInUseErrorText = 'An Element With That ID Already Exists!';
						const nameEmpyErrorText = 'Element Names Cannot Be Empty!';
						if (!rigObject) return;
						if (value.length <= 0) {
							if (!nameErrors.includes(nameEmpyErrorText)) nameErrors.push(nameEmpyErrorText);
							return;
						}
						if (nameErrors.includes(nameEmpyErrorText))
							nameErrors.splice(
								nameErrors.findIndex((e) => e === nameEmpyErrorText),
								1
							);
						if (rigObject.elements.some((e) => e.name === value)) {
							if (!nameErrors.includes(nameAlreadyInUseErrorText))
								nameErrors.push(nameAlreadyInUseErrorText);
							return;
						}
						if (nameErrors.includes(nameAlreadyInUseErrorText))
							nameErrors.splice(
								nameErrors.findIndex((e) => e === nameAlreadyInUseErrorText),
								1
							);
						let layerNode = rigObject.layering_order.find(
							(n) => n.id === currentElement.name && n.type === RigLayeringOrderNodeType.Element
						);
						if (layerNode) layerNode.id = value;
						currentElement.name = value;
					}}
					currentErrors={nameErrors}
				/>
				<Group
					label="Element Group"
					bind:value={currentElement.group_id!}
					rigGroups={rigObject.groups}
				/>
				<Boolean label="Node Expanded" bind:value={nodeExpanded} />
				<Boolean label="Visible" bind:value={currentElement.visible} />
				<Boolean
					label="Debug: Show Position Point"
					bind:value={currentElement.show_position_point}
				/>
				<Color label="Position Point Color" bind:value={currentElement.position_point_color} />
				<Number label="Position Point Radius" bind:value={currentElement.position_point_radius} />
				<Boolean label="Debug: Show Origin Point" bind:value={currentElement.show_origin_point} />
				<Color label="Origin Point Color" bind:value={currentElement.origin_point_color} />
				<Number label="Origin Point Radius" bind:value={currentElement.origin_point_radius} />
				<Boolean label="Debug: Show Points" bind:value={currentElement.show_points} />
				<Color label="Points Color" bind:value={currentElement.points_color} />
				<Number label="Points Radius" bind:value={currentElement.points_radius} />
				<Section label="Offsets">
					<VectorTwo label="Starting Position" bind:value={currentElement.offsets.position} />
					<Number label="Starting Rotation" bind:value={currentElement.offsets.rotation} />
					<VectorTwo label="Starting Scale" bind:value={currentElement.offsets.scale} />
					<Number label="Starting Rotation 2" bind:value={currentElement.offsets.rotation_two} />
					<VectorTwo
						label="Transform Origin"
						bind:value={currentElement.offsets.transform_origin}
					/>
				</Section>
				{#if showLiveTransforms}
				<Section label="Transforms">
					<VectorTwo label="Position" bind:value={currentElement.transforms.position} />
					<Number label="Rotation" bind:value={currentElement.transforms.rotation} />
					<VectorTwo label="Scale" bind:value={currentElement.transforms.scale} />
					<Number label="Rotation 2" bind:value={currentElement.transforms.rotation_two} />
				</Section>
				{/if}
				<Boolean label="Closed Shape" bind:value={currentElement.closed} />
				<Boolean label="Filled Shape" bind:value={currentElement.filled} />
				<Color label="Fill Color" bind:value={currentElement.fill_color} />
				<Color label="Stroke Color" bind:value={currentElement.stroke_color} />
				<Number label="Stroke Width" bind:value={currentElement.stroke_width} />
			{/if}
		{:else if selectedNode?.node_type === SelectedNodeType.Point}
			<!--Point Node-->
			{let currentPoint = $derived(
				selectedNode && selectedNode.node_type === SelectedNodeType.Point
					? rigObject.elements.find((element) => element.guid === selectedNode.parent_node_guid)
							?.points[selectedNode.node_index]
					: null
			)}
			{#if currentPoint}
				<VectorTwo label="Position" bind:value={currentPoint.point} />
				<Enum
					label="Interpolation Type"
					bind:value={currentPoint.interpolation_type}
					rigEnum={RigPointInterpolationTypeEnum}
					onValueChanged={(value: string) => {
						let hasControls = (currentPoint.controls != undefined);
						let controlsLength = hasControls ? currentPoint.controls!.length : 0;
						if (!hasControls && value === RigPointInterpolationType.Linear && controlsLength <= 0) currentPoint.controls = [];
						if ((!hasControls || controlsLength < 1) && value === RigPointInterpolationType.QuadraticBezierCurve) currentPoint.controls = [{x: 0, y: 0}];
						if ((!hasControls || controlsLength < 2) && value === RigPointInterpolationType.CubicBezierCurve) {
							if (controlsLength <= 0) currentPoint.controls = [{x: 0, y: 0}, {x: 0, y: 0}];
							if (controlsLength === 1) currentPoint.controls?.push({
								x: 0,
								y: 0
							});
						}
					}}
				/>
				<Number label="Steps" bind:value={currentPoint.steps} />
				<Boolean label="Show Control Points" bind:value={currentPoint.show_control_points} />
				<Color label="Control Points Color" bind:value={currentPoint.control_point_color} />
				<Number label="Control Points Radius" bind:value={currentPoint.control_point_radius} />
			{/if}
		{:else if selectedNode?.node_type === SelectedNodeType.ControlPoint}
			{let currentControl = $derived(
				selectedNode && selectedNode.node_type === SelectedNodeType.ControlPoint
					? (rigObject.elements.find((element) => element.guid === selectedNode.parent_node_guid)
							?.points?.[selectedNode.node_parent_index]?.controls?.[selectedNode.node_index] ?? null)
					: null
			)}
			{#if currentControl}
				<VectorTwo label="Position" bind:value={currentControl} />
			{/if}
		{:else}
			<!--Render Nothing-->
		{/if}
	{/if}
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
	.props-container {
		display: flex;
		flex-direction: column;
		padding: 15px;
		padding-bottom: 100px;
		gap: 10px;
		overflow-y: auto;
		overflow-x: hidden;
		height: 100%;
		scrollbar-color: var(--primary) transparent;
	}
</style>
