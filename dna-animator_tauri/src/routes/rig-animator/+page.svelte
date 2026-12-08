<script lang="ts">
    import { onDestroy } from "svelte";
    import { appState } from "../../AppState.svelte";
    import { createDefaultRigObject, RemoveKeysFromObject, SelectedNodeType, type RigObject } from "../../DNARig";
    import { platformApi } from "../../PlatformApi";
    import { Colors, Copy, Cut, Find, Miscellaneous, Paste, Redo, registerHeaderActions, TextAndFont, Undo } from "../header-actions.svelte";

    const pageId = "rig_animator";
	let savedChanges = $state(true);
	let pageState = $derived(
		appState.pageStates.find((ps) => ps.id === pageId),
	);
	let rigObject: RigObject | null | undefined = $derived(
		pageState?.loadedRig,
	);
	let showRigRestorePoints = $state(false);

    async function saveRig() {
		if (!pageState) return;
		console.log("Save Rig!");
		if (!pageState.loadedRig) {
			console.log("Failed to save rig as it is null in the appstate!");
			return;
		}
		//cut the runtime properties out of the rig object.
		let cleanedRigObject: RigObject = RemoveKeysFromObject(rigObject, [
			"transforms",
			"previewRender",
			"guid",
		]);
		if (!pageState.loadedRigFilePath) {
			console.log("Unable to save rig as the file path is invalid!");
			saveRigAs();
			return;
		}
		let result = await platformApi.saveOrCreateFile(
			pageState.loadedRigFilePath,
			JSON.stringify(cleanedRigObject, null, 2),
		);
		console.log(
			result ? "Saved Rig Successfully!" : "Failed to save rig :(",
		);
		savedChanges = true;
		appState.UpdatePageStatePartial(pageId, { title: "Rig Animator" });
	}
	async function saveRigAs() {
		if (!pageState) return;
		console.log("Save Rig As!");
		if (!pageState.loadedRig) {
			console.log("Failed to save rig as it is null in the appstate!");
			return;
		}
		//cut the runtime properties out of the rig object.
		let cleanedRigObject: RigObject = RemoveKeysFromObject(rigObject, [
			"transforms",
			"previewRender",
			"guid",
		]);
		let result = await platformApi.saveNewFile(
			"Save New Rig",
			[
				{
					name: "DNA Rig Files",
					extensions: ["dnar", "json"],
				}
			]
		);
		if (result) {
			await platformApi.saveOrCreateFile(result, JSON.stringify(cleanedRigObject, null, 2));
			console.log("Successfully saved new rig!");
			appState.UpdatePageStateLoadedRigFilePath(pageId, result);
		} else {
			console.log("Failed to save new rig :(");
		}
		savedChanges = true;
		appState.UpdatePageStatePartial(pageId, { title: "Rig Animator" });
	}
	function closeRig() {
		console.log("Close rig");
		if (!pageState) return;
		appState.UpdatePageStateLoadedRig(pageId, null);
		appState.UpdatePageStateLoadedRigFilePath(pageId, null);
		appState.UpdatePageStateSelectedNode(pageId, null);
		appState.UpdatePageStateExpandedNodes(pageId, []);
		appState.ResetPageStateRestorePoints(pageId);
		pageState.nodeFrames = [];
		appState.ForceLocalStorageUpdate();
	}
	function newRig() {
		if (!pageState) return;
		appState.UpdatePageStateExpandedNodes(pageId, []);
		appState.UpdatePageStateLoadedRig(pageId, createDefaultRigObject());
		appState.UpdatePageStateLoadedRigFilePath(pageId, null);
		appState.UpdatePageStateSelectedNode(pageId, null);
		appState.ResetPageStateRestorePoints(pageId);
		console.log("New Rig!");
		pageState.nodeFrames = [];
	}
	async function importRig() {
		if (!pageState) return;
		console.log("Import Rig!");

		let selectedFilePath = await platformApi.openFileDialog(
			"Select a Rig File",
			"DNA Rig Files",
			[
				{
					name: "DNA Rig File",
					extensions: ["dnar", "json"],
				},
			],
		);
		console.log("Rig File Path: " + selectedFilePath);
		if (!selectedFilePath) {
			console.log("Failed to get rig file path!");
			return;
		}
		let fileData = await platformApi.readTextFile(selectedFilePath);
		if (!fileData) {
			console.error("Unable to read rig file!");
			return;
		}
		let rigObject: RigObject | null = JSON.parse(fileData) as RigObject;
		rigObject = createDefaultRigObject(rigObject);
		if (rigObject) {
			//create the runtime transforms in the object.
			rigObject.groups.forEach((group) => {
				group.guid = crypto.randomUUID();
				group.transforms = {
					position: {
						x: 0,
						y: 0,
					},
					rotation: 0,
					scale: {
						x: 1,
						y: 1,
					},
					rotation_two: 0,
				};
			});

			rigObject.elements.forEach((element) => {
				element.guid = crypto.randomUUID();
				element.transforms = {
					position: {
						x: 0,
						y: 0,
					},
					rotation: 0,
					scale: {
						x: 1,
						y: 1,
					},
					rotation_two: 0,
				};
			});
		}
		appState.UpdatePageStateExpandedNodes(pageId, []);
		appState.UpdatePageStateLoadedRig(pageId, rigObject);
		appState.UpdatePageStateLoadedRigFilePath(pageId, selectedFilePath);
		appState.ResetPageStateRestorePoints(pageId);
		pageState.rigRestorePoints.push(rigObject);
		pageState.nodeFrames = [];
	}
	function openRigInFileExplorer() {
		if (!pageState) return;
		console.log("Open File Explorer!");
		if (!pageState.loadedRigFilePath) {
			console.log("Failed to get rig file path from appstate!");
			return;
		}
		let splicedPath = pageState.loadedRigFilePath.split("\\");
		let splicedFolderPath = splicedPath.splice(splicedPath.length - 2, 1);
		let joinedFolderPath = splicedFolderPath.join("");
		console.log(joinedFolderPath);
		platformApi.openFolderOrFileInFileExplorer(joinedFolderPath, pageState.loadedRigFilePath, true);
	}
	function createRigRestorePoint() {
		if (!rigObject || !pageState) {
			//popup notification saying restore point failed
			return;
		}
		pageState.rigRestorePoints.push($state.snapshot(rigObject));
		//popup notification saying restore point created
	}
	function loadRigRestorePoint() {
		showRigRestorePoints = true;
	}
	function exportRigPreviewAsPng() {
		let canvas = document.getElementById(
			"rig-display",
		) as HTMLCanvasElement;
		if (!canvas) {
			console.error("Unable to get canvas element!");
			return;
		}
		canvas.toBlob((blob) => {
			if (!blob) return;
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.download = url;
			link.href = url;
			link.click();
			URL.revokeObjectURL(url);
		}, "image/png");
	}

	registerHeaderActions({
		file: [
			{
				id: "closeAnimator",
				action: () => {
					navigation.navigate("/");
				},
			},
			{
				id: "closeRig",
				action: closeRig,
			},
			{
				id: "importRig",
				action: async () => importRig(),
			},
			{
				id: "newRig",
				action: newRig,
			},
			{
				id: "saveRig",
				action: saveRig,
			},
			{
				id: "saveRigAs",
				action: saveRigAs,
			},
			{
				id: "openInFileExplorer",
				action: openRigInFileExplorer,
			},
			{
				id: "createRigRestorePoint",
				action: createRigRestorePoint,
			},
			{
				id: "loadRigRestorePoint",
				action: loadRigRestorePoint,
			},
			{
				id: "exportPreviewAsImage",
				action: exportRigPreviewAsPng,
			},
		],
		edit: [
			{
				id: "undo",
				action: Undo,
			},
			{
				id: "redo",
				action: Redo,
			},
			{
				id: "cut",
				action: Cut,
			},
			{
				id: "copy",
				action: Copy,
			},
			{
				id: "paste",
				action: Paste,
			},
			{
				id: "find",
				action: Find,
			},
		],
		view: [
			{
				id: "toggleRigTree",
				action: () => {},
			},
			{
				id: "togglePropertiesExplorer",
				action: () => {
					console.log("Toggle Props Explorer!");
				},
			},
			{
				id: "toggleDraggableIndicators",
				action: () => {
					console.log("Toggle Drag Indicators!");
				},
			},
			{
				id: "toggleSensorsSimulation",
				action: () => {},
			},
		],
		options: [
			{
				id: "colors",
				action: Colors,
			},
			{
				id: "textAndFont",
				action: TextAndFont,
			},
			{
				id: "miscellaneous",
				action: Miscellaneous,
			},
			{
				id: "changeTheme",
				action: () => {
					let themeToChangeTo = appState.config.theme;
					if (themeToChangeTo >= 2) {
						themeToChangeTo = 0;
					} else {
						themeToChangeTo++;
					}
					appState.ChangeTheme(themeToChangeTo);
				},
			},
		],
		device: [
			{
				id: "toggleDeviceLivePreview",
				action: () => {},
			},
		],
	});
	onDestroy(() => {
		registerHeaderActions({});
		window.removeEventListener("keydown", HandleKeyPress);
	}); //clears the registered actions obviously

	//Make keybinds bindable at some point. Probably after the visual editor is finished.
	function HandleKeyPress(e: KeyboardEvent) {
		let keybind = appState.config.keybindings.find(
			(k) =>
				k.keycode === e.code &&
				k.shift === e.shiftKey &&
				k.ctrl === e.ctrlKey &&
				k.alt === e.altKey,
		);
		if (!keybind) return;
		e.preventDefault();

		switch (keybind.keybind_id) {
			case "undo":
				appState.UndoLastChangeFromPageStateHistory(pageId);
				break;
			case "redo":
				appState.RedoLastUndonChangeFromPageStateHistory(pageId);
				break;
			case "close_rig":
				closeRig();
				break;
			case "import_rig":
				importRig();
				break;
			case "new_rig":
				newRig();
				break;
			case "save_rig":
				saveRig();
				break;
			case "save_rig_as":
				saveRigAs();
				break;
			case "open_rig_in_file_explorer":
				openRigInFileExplorer();
				break;
			case "create_rig_restore_point":
				createRigRestorePoint();
				break;
			case "load_rig_restore_point":
				loadRigRestorePoint();
				break;
			case "export_rig_preview_as_png":
				exportRigPreviewAsPng();
				break;
		}
	}

	$effect(() => {
		window.addEventListener("keydown", HandleKeyPress);
	});

	$effect(() => {
		let config = {
			title: "Rig Animator",
		};
		config.title = config.title + (savedChanges ? "" : " *");
		appState.UpdatePageStatePartial(pageId, config);
	});

	$effect(() => {
		if (pageState && rigObject) {
			JSON.stringify(rigObject);
			savedChanges = false;
			appState.UpdatePageStatePartial(pageId, {
				title: "Rig Animator *",
			});

			//remove elements/groups inside the expanded nodes that don't exist in the rig elements/groups.
			pageState.expandedNodes?.slice().forEach((n) => {
				if (n.node_type === SelectedNodeType.Element) {
					let elementExists = false;
					rigObject.elements.forEach((e) => {
						if (e.guid === n.node_guid) elementExists = true;
					});
					if (!elementExists) {
						pageState.expandedNodes?.splice(
							pageState.expandedNodes.findIndex(
								(n1) =>
									n1.node_type === n.node_type && n1.node_guid === n.node_guid,
							),
							1,
						);
						console.log(
							"Removed unused element node from expandedElements",
						);
					}
				} else if (n.node_type === SelectedNodeType.Group) {
					let groupExists = false;
					rigObject.groups.forEach((g) => {
						if (g.guid === n.node_guid) groupExists = true;
					});
					if (!groupExists) {
						pageState.expandedNodes?.splice(
							pageState.expandedNodes.findIndex(
								(n1) =>
									n1.node_type === n.node_type && n1.node_guid === n.node_guid,
							),
							1,
						);
						console.log(
							"Removed unused group node from expandedElements",
						);
					}
				}
			});
		}
	});
</script>





<style>

</style>