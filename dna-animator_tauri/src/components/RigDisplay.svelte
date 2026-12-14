<script lang="ts">
	import { onMount, untrack } from "svelte";
	import {
		appState,
		VisualEditorModes,
		VisualEditorSelectToolModes,
		VisualEditorTools,
	} from "../AppState.svelte";
	import {
		AreNodeFrameDetailsEqual,
		NodeType,
		RigLayeringOrderNodeType,
		RigPointInterpolationType,
		SelectedNodeType,
		type RigAnimationKeyframe,
		type RigElement,
		type RigVector2,
	} from "../DNARig";
	import Boolean from "./PropertiesExplorerComponents/Boolean.svelte";
	import Color from "./PropertiesExplorerComponents/Color.svelte";
	import VectorTwo from "./PropertiesExplorerComponents/VectorTwo.svelte";
    import Text from "./PropertiesExplorerComponents/Text.svelte";

	let canvas: HTMLCanvasElement;
	let displayWidth = $state(0);
	let displayHeight = $state(0);
	let displayShortestSide = $derived(Math.min(displayWidth, displayHeight));
	let scaleUnit = $derived(displayShortestSide / 200); //fixed "grid" of 200x200 "pixels" -100 <-> +100

	let displayOrigin: RigVector2 = $derived({
		x: displayWidth / 2,
		y: displayHeight / 2,
	});

	let frameId = 0;

	let { pageId }: { pageId: string } = $props();
	let pageState = $derived(
		appState.pageStates.find((ps) => ps.id === pageId),
	);
	let rigObject = $derived(pageState?.loadedRig);
	let showSettingsPanel = $state(false);
	let gridOverlay = $derived(pageState?.showGridOverlay ?? false);
	let gridColumnsAndRows: RigVector2 = $derived(
		pageState?.gridColumnsAndRows ?? { x: 10, y: 10 },
	);
	let gridStrokeColor: string = $derived(
		pageState?.gridStrokeColor ?? "#ffffff",
	);
	let visualEditingEnabled = $derived(
		pageState?.visualEditorEnabled ?? false,
	);
	let currentVisualEditorTool = $derived(pageState?.currentVisualEditorTool);
	let isDragging = $state(false);
	let grabOffset: RigVector2 = $state({ x: 0, y: 0 });
	let lockHorizontal = $state(false); //whether or not the position can only be changed on the x axis.
	let lockVertical = $state(false); //whether or not the position can only be changed on the y axis.
	let cursorStartPosition: RigVector2 = $state({ x: 0, y: 0 });
	let isRotating = $state(false);
	let rotationCircle = $state("One"); //'One' or 'Two'
	let isScaling = $state(false);
	let scalingAxis = $state("X"); //'X' or 'Y'
	let scaleStep = $state(0.001);
	let lastScaleDistance: number | null = $state(null);

	let absoluteBoxStep = $derived(5 * scaleUnit);
	let absoluteLineLength = $derived(25 * scaleUnit);
	let absoluteArrowSideLength = $derived(3 * scaleUnit);

	let absoluteRotationCircleRadius = $derived(30 * scaleUnit);
	let absoluteRotationTwoCircleRadius = $derived(35 * scaleUnit);

	let absoluteScaleArrowDistance = $derived(40 * scaleUnit);
	let absoluteScaleArrowSideLength = $derived(4 * scaleUnit);

	let showSelectToolContextMenu = $state(false);
	let lastCursorPositionAfterRightClick: RigVector2 = $state({ x: 0, y: 0 });

	let camera = $state({
		x: 0,
		y: 0,
		zoom: 1,
	});
	const zoomStep = 0.05;
	const maxZoom = 20;
	const minZoom = 0.1;

	let animationName = $state("");

	function CalculatePhysicalPositionFromRigCenter(
		point: RigVector2,
	): RigVector2 {
		if (!rigObject) return { x: 0, y: 0 };
		let virtualRigCenter: RigVector2 = {
			x: rigObject.offsets.position.x + rigObject.transforms.position.x,
			y: rigObject.offsets.position.y + rigObject.transforms.position.y,
		};
		let physicalRigCenter: RigVector2 = {
			x: displayOrigin.x + virtualRigCenter.x * scaleUnit,
			y: displayOrigin.y + virtualRigCenter.y * scaleUnit,
		};
		return {
			x: physicalRigCenter.x + point.x * scaleUnit,
			y: physicalRigCenter.y + point.y * scaleUnit,
		};
	}
	function CalculatePhysicalPositionFromPhysicalPosition(
		pointToCalc: RigVector2,
		physicalPoint: RigVector2,
		rHat: RigVector2,
		uHat: RigVector2,
	): RigVector2 {
		let temp = {
			x: rHat.x * pointToCalc.x + uHat.x * pointToCalc.y,
			y: rHat.y * pointToCalc.x + uHat.y * pointToCalc.y,
		};
		pointToCalc = temp;
		return {
			x: physicalPoint.x + pointToCalc.x * scaleUnit,
			y: physicalPoint.y + pointToCalc.y * scaleUnit,
		};
	}

	function RotatePhysicalPoint(
		physicalPoint: RigVector2,
		degrees: number,
	): RigVector2 {
		let radians = degrees * (Math.PI / 180);
		let tempX = physicalPoint.x;
		let tempY = physicalPoint.y;
		physicalPoint.x = tempX * Math.cos(radians) - tempY * Math.sin(radians);
		physicalPoint.y = tempX * Math.sin(radians) + tempY * Math.cos(radians);

		return physicalPoint;
	}
	function ScalePhysicalPoint(
		physicalPoint: RigVector2,
		scaleMultiplier: RigVector2,
	): RigVector2 {
		if (!rigObject) return { x: 0, y: 0 };
		physicalPoint.x = physicalPoint.x * scaleMultiplier.x;
		physicalPoint.y = physicalPoint.y * scaleMultiplier.y;
		return physicalPoint;
	}
	function CalculatePointPositionWithParams(
		physicalOrigin: RigVector2,
		physicalPoint: RigVector2,
		degreesOfRotation: number,
		scaleMultiplier: RigVector2,
		degreesOfRotationTwo: number,
	) {
		physicalPoint.x -= physicalOrigin.x;
		physicalPoint.y -= physicalOrigin.y;
		physicalPoint = RotatePhysicalPoint(physicalPoint, degreesOfRotation); //rotate
		physicalPoint = ScalePhysicalPoint(physicalPoint, scaleMultiplier); //scale
		physicalPoint = RotatePhysicalPoint(
			physicalPoint,
			degreesOfRotationTwo,
		); //rotate after scaling
		physicalPoint.x += physicalOrigin.x;
		physicalPoint.y += physicalOrigin.y;
		return physicalPoint;
	}
	function CalculateNewPhysicalPositionWithParamsInversed(
		physicalOrigin: RigVector2,
		physicalPoint: RigVector2,
		degreesOfRotation: number,
		scaleMultiplier: RigVector2,
		degreesOfRotationTwo: number,
	) {
		if (scaleMultiplier.x === 0 || scaleMultiplier.y === 0)
			return physicalPoint;
		physicalPoint.x -= physicalOrigin.x;
		physicalPoint.y -= physicalOrigin.y;
		physicalPoint = RotatePhysicalPoint(
			physicalPoint,
			-degreesOfRotationTwo,
		);
		physicalPoint = ScalePhysicalPoint(physicalPoint, {
			x: 1 / scaleMultiplier.x,
			y: 1 / scaleMultiplier.y,
		});
		physicalPoint = RotatePhysicalPoint(physicalPoint, -degreesOfRotation);
		physicalPoint.x += physicalOrigin.x;
		physicalPoint.y += physicalOrigin.y;
		return physicalPoint;
	}

	function IsPhysicalPointWithinElement(
		physicalPoint: RigVector2,
		elementPointsPhysicalPositions: RigVector2[],
	) {
		//using the even-odd rule
		let crossCounter = 0;
		elementPointsPhysicalPositions.slice().forEach((p, pIndex) => {
			let nextIndex =
				pIndex === elementPointsPhysicalPositions.length - 1
					? 0
					: pIndex + 1;
			let np = elementPointsPhysicalPositions[nextIndex];
			if (
				(p.y > physicalPoint.y && np.y > physicalPoint.y) ||
				(p.y < physicalPoint.y && np.y < physicalPoint.y) ||
				(physicalPoint.x > p.x && physicalPoint.x > np.x)
			)
				return; //skip it
			let lineMinX = 0;
			let lineMaxX = 0;
			let lineMinY = 0;
			let lineMaxY = 0;
			if (p.x < np.x) {
				lineMinX = p.x;
				lineMaxX = np.x;
			} else if (p.x === np.x) {
				lineMinX = p.x;
				lineMaxX = p.x;
			} else if (p.x > np.x) {
				lineMinX = np.x;
				lineMaxX = p.x;
			}
			if (p.y < np.y) {
				lineMinY = p.y;
				lineMaxY = np.y;
			} else if (p.y === np.y) {
				lineMinY = p.y;
				lineMaxY = p.y;
			} else if (p.y > np.y) {
				lineMinY = np.y;
				lineMaxY = p.y;
			}

			//NOT WORKING!!
			//This includes lines that are behind the point, but the maxX is greater than the point's x.
			//Like a triangle
			//													 *B
			//
			//
			//
			//
			//									o
			//
			//
			//
			//
			//*A												   *C
			//line AB will count as a cross.

			let M = (np.y - p.y) / (np.x - p.x);
			let xIntercept = p.x + (physicalPoint.y - p.y) / M;
			if (
				physicalPoint.y >= lineMinY &&
				physicalPoint.y < lineMaxY &&
				xIntercept >= physicalPoint.x
			) {
				crossCounter += 1;
			}
		});

		return crossCounter % 2 !== 0; //return true if odd, false if even.
	}

	/*VISUAL EDITOR TOOLS*/
	function DrawMoveTool(
		physicalPosition: RigVector2,
		compact: boolean = false,
	) {
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		let displayShortestSide = Math.min(displayWidth, displayHeight);
		const scaleUnit = displayShortestSide / 200; //fixed "grid" of 200x200 "pixels" -100 <-> +100
		let absoluteBoxStep = 5 * scaleUnit;
		let absoluteLineLength = 25 * scaleUnit;
		let absoluteArrowSideLength = 3 * scaleUnit;

		if (compact) {
			absoluteLineLength = absoluteLineLength / 2;
		}
		ctx.beginPath();
		ctx.lineWidth = 2;
		ctx.moveTo(
			physicalPosition.x - absoluteBoxStep,
			physicalPosition.y - absoluteBoxStep,
		); //top left
		ctx.lineTo(
			physicalPosition.x + absoluteBoxStep,
			physicalPosition.y - absoluteBoxStep,
		); //top right
		ctx.lineTo(
			physicalPosition.x + absoluteBoxStep,
			physicalPosition.y + absoluteBoxStep,
		); //bottom right
		ctx.lineTo(
			physicalPosition.x - absoluteBoxStep,
			physicalPosition.y + absoluteBoxStep,
		); //bottom left
		ctx.closePath();
		ctx.strokeStyle = "#fcba03"; //yellow box outline
		ctx.stroke();
		//draw the y axis arrow
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.moveTo(physicalPosition.x, physicalPosition.y - absoluteBoxStep); //move to center top of box
		ctx.lineTo(
			physicalPosition.x,
			physicalPosition.y - (absoluteLineLength + absoluteBoxStep),
		); //move up
		ctx.closePath();
		ctx.strokeStyle = "#156307";
		ctx.fillStyle = "#156307";
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(
			physicalPosition.x - absoluteArrowSideLength,
			physicalPosition.y - (absoluteLineLength + absoluteBoxStep),
		);
		ctx.lineTo(
			physicalPosition.x,
			physicalPosition.y -
				(absoluteArrowSideLength +
					absoluteLineLength +
					absoluteBoxStep),
		);
		ctx.lineTo(
			physicalPosition.x + absoluteArrowSideLength,
			physicalPosition.y - (absoluteLineLength + absoluteBoxStep),
		);
		ctx.stroke();
		ctx.fill();
		//draw the x axis arrow
		ctx.beginPath();
		ctx.moveTo(physicalPosition.x + absoluteBoxStep, physicalPosition.y);
		ctx.lineTo(
			physicalPosition.x + absoluteBoxStep + absoluteLineLength,
			physicalPosition.y,
		);
		ctx.closePath();
		ctx.strokeStyle = "#9c0606";
		ctx.fillStyle = "#9c0606";
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(
			physicalPosition.x + absoluteBoxStep + absoluteLineLength,
			physicalPosition.y - absoluteArrowSideLength,
		);
		ctx.lineTo(
			physicalPosition.x +
				absoluteBoxStep +
				absoluteLineLength +
				absoluteArrowSideLength,
			physicalPosition.y,
		);
		ctx.lineTo(
			physicalPosition.x + absoluteBoxStep + absoluteLineLength,
			physicalPosition.y + absoluteArrowSideLength,
		);
		ctx.closePath();
		ctx.stroke();
		ctx.fill();
	}
	function DrawRotateTool(
		physicalPosition: RigVector2,
		compact: boolean = true,
	) {
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		let displayShortestSide = Math.min(displayWidth, displayHeight);
		const scaleUnit = displayShortestSide / 200; //fixed "grid" of 200x200 "pixels" -100 <-> +100
		let absoluteRotationCircleRadius = 30 * scaleUnit;
		let absoluteRotationTwoCircleRadius = 35 * scaleUnit;

		if (compact) {
			absoluteRotationCircleRadius = absoluteRotationCircleRadius / 3;
			absoluteRotationTwoCircleRadius =
				absoluteRotationTwoCircleRadius / 2;
			ctx.lineWidth = 3;
		}
		ctx.beginPath();
		ctx.arc(
			physicalPosition.x,
			physicalPosition.y,
			absoluteRotationCircleRadius,
			0,
			360,
		);
		ctx.strokeStyle = "#21a698";
		ctx.stroke();
		ctx.closePath();
		ctx.beginPath();
		ctx.arc(
			physicalPosition.x,
			physicalPosition.y,
			absoluteRotationTwoCircleRadius,
			0,
			360,
		);
		ctx.strokeStyle = "#9b22a3";
		ctx.stroke();
		ctx.closePath();
	}
	function DrawScaleTool(
		physicalPosition: RigVector2,
		compact: boolean = true,
	) {
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		let displayShortestSide = Math.min(displayWidth, displayHeight);
		const scaleUnit = displayShortestSide / 200; //fixed "grid" of 200x200 "pixels" -100 <-> +100
		let absoluteScaleArrowDistance = 40 * scaleUnit;
		let absoluteScaleArrowSideLength = 4 * scaleUnit;

		let arrowDistance = compact
			? absoluteScaleArrowDistance / 3
			: absoluteScaleArrowDistance;
		ctx.lineWidth = 1.5 * scaleUnit;
		//y axis arrow
		ctx.beginPath();
		ctx.moveTo(
			physicalPosition.x - absoluteScaleArrowSideLength,
			physicalPosition.y - arrowDistance,
		);
		ctx.lineTo(
			physicalPosition.x,
			physicalPosition.y - arrowDistance - absoluteScaleArrowSideLength,
		);
		ctx.lineTo(
			physicalPosition.x + absoluteScaleArrowSideLength,
			physicalPosition.y - arrowDistance,
		);
		ctx.strokeStyle = "#d19a04";
		ctx.stroke();
		//x axis arrow
		ctx.beginPath();
		ctx.moveTo(
			physicalPosition.x + arrowDistance,
			physicalPosition.y - absoluteScaleArrowSideLength,
		);
		ctx.lineTo(
			physicalPosition.x + arrowDistance + absoluteScaleArrowSideLength,
			physicalPosition.y,
		);
		ctx.lineTo(
			physicalPosition.x + arrowDistance,
			physicalPosition.y + absoluteScaleArrowSideLength,
		);
		ctx.strokeStyle = "#0551a3";
		ctx.stroke();
	}

	function DrawElement(
		element: RigElement,
		parentPosition: RigVector2,
		xAxis: RigVector2,
		yAxis: RigVector2,
	) {
		const ctx = canvas.getContext("2d");
		if (!rigObject || !ctx || !element.visible) return;
		ctx.fillStyle = element.fill_color;
		ctx.strokeStyle = element.stroke_color;
		ctx.lineWidth = element.stroke_width;
		let displayShortestSide = Math.min(displayWidth, displayHeight);
		const scaleUnit = displayShortestSide / 200; //fixed "grid" of 200x200 "pixels" -100 <-> +100

		let elementVirtualTotalPosition: RigVector2 = {
			x: element.offsets.position.x + element.transforms.position.x,
			y: element.offsets.position.y + element.transforms.position.y,
		};
		let elementVirtualOrigin: RigVector2 = {
			x:
				elementVirtualTotalPosition.x +
				element.offsets.transform_origin.x,
			y:
				elementVirtualTotalPosition.y +
				element.offsets.transform_origin.y,
		};
		let elementRotation =
			element.offsets.rotation + element.transforms.rotation;
		let elementScale: RigVector2 = {
			x: element.offsets.scale.x * element.transforms.scale.x,
			y: element.offsets.scale.y * element.transforms.scale.y,
		};
		let elementRotationTwo =
			element.offsets.rotation_two + element.transforms.rotation_two;

		//calculate the elements position from the group's position and apply the groups rotation/direction with its axies
		let elementCalculatedPosition =
			CalculatePhysicalPositionFromPhysicalPosition(
				elementVirtualTotalPosition,
				parentPosition,
				xAxis,
				yAxis,
			);
		let elementCalculatedOrigin =
			CalculatePhysicalPositionFromPhysicalPosition(
				elementVirtualOrigin,
				parentPosition,
				xAxis,
				yAxis,
			);

		let elementXAxis = { x: 1, y: 0 };
		let elementYAxis = { x: 0, y: 1 };

		elementXAxis = RotatePhysicalPoint(elementXAxis, elementRotation);
		elementYAxis = RotatePhysicalPoint(elementYAxis, elementRotation);
		elementXAxis = ScalePhysicalPoint(elementXAxis, elementScale);
		elementYAxis = ScalePhysicalPoint(elementYAxis, elementScale);
		elementXAxis = RotatePhysicalPoint(elementXAxis, elementRotationTwo);
		elementYAxis = RotatePhysicalPoint(elementYAxis, elementRotationTwo);
		const elementWorldX = {
			x: xAxis.x * elementXAxis.x + yAxis.x * elementXAxis.y,
			y: xAxis.y * elementXAxis.x + yAxis.y * elementXAxis.y,
		};
		const elementWorldY = {
			x: xAxis.x * elementYAxis.x + yAxis.x * elementYAxis.y,
			y: xAxis.y * elementYAxis.x + yAxis.y * elementYAxis.y,
		};

		const o = element.offsets.transform_origin;
		elementCalculatedPosition =
			CalculatePhysicalPositionFromPhysicalPosition(
				{ x: -o.x, y: -o.y },
				elementCalculatedOrigin,
				elementWorldX,
				elementWorldY,
			);

		let pointFrame = pageState?.nodeFrames.find((n) =>
			AreNodeFrameDetailsEqual(n.node_deets, {
				node_type: SelectedNodeType.Element,
				node_guid: element.guid,
			}),
		);
		if (
			!pointFrame ||
			pointFrame.physicalPosition.x !== elementCalculatedPosition.x ||
			pointFrame.physicalPosition.y !== elementCalculatedPosition.y
		) {
			appState.AddOrUpdatePageStateNodeFrame(pageId, {
				node_deets: {
					node_type: SelectedNodeType.Element,
					node_guid: element.guid,
				},
				physicalPosition: elementCalculatedPosition,
				physicalTransformOrigin: { x: 0, y: 0 },
				worldX: elementWorldX,
				worldY: elementWorldY,
			});
		}

		//all calculations are from the current point to the next point, never backwards.
		ctx.beginPath();
		element.points.slice().forEach((point, index) => {
			let calculatedPointPosition =
				CalculatePhysicalPositionFromPhysicalPosition(
					point.point,
					elementCalculatedPosition,
					elementWorldX,
					elementWorldY,
				);
			let nextPointIndex =
				index >= element.points.length - 1 ? 0 : index + 1;
			let nextPoint = element.points[nextPointIndex];
			if (!nextPoint) return;
			if (nextPointIndex === 0 && !element.closed) return;
			let pointFrame = pageState?.nodeFrames.find((n) =>
				AreNodeFrameDetailsEqual(n.node_deets, {
					node_type: SelectedNodeType.Point,
					parent_node_guid: element.guid,
					node_index: index,
				}),
			);
			if (
				!pointFrame ||
				pointFrame.physicalPosition.x !== calculatedPointPosition.x ||
				pointFrame.physicalPosition.y !== calculatedPointPosition.y
			) {
				appState.AddOrUpdatePageStateNodeFrame(pageId, {
					node_deets: {
						node_type: SelectedNodeType.Point,
						parent_node_guid: element.guid,
						node_index: index,
					},
					physicalPosition: calculatedPointPosition,
					physicalTransformOrigin: { x: 0, y: 0 },
					worldX: elementWorldX,
					worldY: elementWorldY,
				});
			}
			let calculatedNextPointPosition =
				CalculatePhysicalPositionFromPhysicalPosition(
					nextPoint.point,
					elementCalculatedPosition,
					elementWorldX,
					elementWorldY,
				);
			if (index === 0)
				ctx.moveTo(
					calculatedPointPosition.x,
					calculatedPointPosition.y,
				); //move to first point's position
			if (
				!point.controls ||
				point.controls.length < 1 ||
				point.interpolation_type === RigPointInterpolationType.Linear
			) {
				//linear interpolation to the next point
				ctx.lineTo(
					calculatedNextPointPosition.x,
					calculatedNextPointPosition.y,
				);
			} else if (
				point.interpolation_type ===
					RigPointInterpolationType.QuadraticBezierCurve ||
				(point.interpolation_type ===
					RigPointInterpolationType.CubicBezierCurve &&
					point.controls.length < 2)
			) {
				//quadratic bezier curve interpolation to the next point
				let steps = point.steps;
				for (let i = 1; i <= steps; i++) {
					const timeStep = i / steps;
					let control = point.controls[0];
					let controlPoint = {
						x: point.point.x + control.x,
						y: point.point.y + control.y,
					};
					let calculatedPathPointVirtual: RigVector2 = {
						x:
							Math.pow(1 - timeStep, 2) * point.point.x +
							2 * (1 - timeStep) * timeStep * controlPoint.x +
							Math.pow(timeStep, 2) * nextPoint.point.x,
						y:
							Math.pow(1 - timeStep, 2) * point.point.y +
							2 * (1 - timeStep) * timeStep * controlPoint.y +
							Math.pow(timeStep, 2) * nextPoint.point.y,
					};
					let calculatedPathPointPhysical =
						CalculatePhysicalPositionFromPhysicalPosition(
							calculatedPathPointVirtual,
							elementCalculatedPosition,
							elementWorldX,
							elementWorldY,
						);
					ctx.lineTo(
						calculatedPathPointPhysical.x,
						calculatedPathPointPhysical.y,
					);
					let frame = pageState?.nodeFrames.find((nf) =>
						AreNodeFrameDetailsEqual(nf.node_deets, {
							node_type: NodeType.PathPoint,
							parent_node_guid: element.guid,
							node_parent_index: index,
							node_index: i,
						}),
					);
					if (
						!frame ||
						frame.physicalPosition.x !==
							calculatedPathPointPhysical.x ||
						frame.physicalPosition.y !==
							calculatedPathPointPhysical.y
					) {
						appState.AddOrUpdatePageStateNodeFrame(pageId, {
							node_deets: {
								node_type: NodeType.PathPoint,
								parent_node_guid: element.guid,
								node_parent_index: index,
								node_index: i,
							},
							physicalPosition: calculatedPathPointPhysical,
							physicalTransformOrigin: { x: 0, y: 0 },
							worldX: elementWorldX,
							worldY: elementWorldY,
						});
					}
				}
			} else if (
				point.interpolation_type ===
					RigPointInterpolationType.CubicBezierCurve &&
				point.controls.length === 2
			) {
				//cubic bezier curve interpolation to the next point
				let steps = point.steps;
				for (let i = 1; i <= steps; i++) {
					const timeStep = i / steps;
					let control = point.controls[0];
					let controlTwo = point.controls[1];
					let controlPoint = {
						x: point.point.x + control.x,
						y: point.point.y + control.y,
					};
					let controlPointTwo = {
						x: point.point.x + controlTwo.x,
						y: point.point.y + controlTwo.y,
					};
					let calculatedPathPointVirtual: RigVector2 = {
						x:
							Math.pow(1 - timeStep, 3) * point.point.x +
							3 *
								Math.pow(1 - timeStep, 2) *
								timeStep *
								controlPoint.x +
							3 *
								(1 - timeStep) *
								Math.pow(timeStep, 2) *
								controlPointTwo.x +
							Math.pow(timeStep, 3) * nextPoint.point.x,
						y:
							Math.pow(1 - timeStep, 3) * point.point.y +
							3 *
								Math.pow(1 - timeStep, 2) *
								timeStep *
								controlPoint.y +
							3 *
								(1 - timeStep) *
								Math.pow(timeStep, 2) *
								controlPointTwo.y +
							Math.pow(timeStep, 3) * nextPoint.point.y,
					};
					let calculatedPathPointPhysical =
						CalculatePhysicalPositionFromPhysicalPosition(
							calculatedPathPointVirtual,
							elementCalculatedPosition,
							elementWorldX,
							elementWorldY,
						);
					ctx.lineTo(
						calculatedPathPointPhysical.x,
						calculatedPathPointPhysical.y,
					);
					let frame = pageState?.nodeFrames.find((nf) =>
						AreNodeFrameDetailsEqual(nf.node_deets, {
							node_type: NodeType.PathPoint,
							parent_node_guid: element.guid,
							node_parent_index: index,
							node_index: i,
						}),
					);
					if (
						!frame ||
						frame.physicalPosition.x !==
							calculatedPathPointPhysical.x ||
						frame.physicalPosition.y !==
							calculatedPathPointPhysical.y
					) {
						appState.AddOrUpdatePageStateNodeFrame(pageId, {
							node_deets: {
								node_type: NodeType.PathPoint,
								parent_node_guid: element.guid,
								node_parent_index: index,
								node_index: i,
							},
							physicalPosition: calculatedPathPointPhysical,
							physicalTransformOrigin: { x: 0, y: 0 },
							worldX: elementWorldX,
							worldY: elementWorldY,
						});
					}
				}
			}
		});
		if (pageState) {
			for (
				let frameIndex = pageState.nodeFrames.length - 1;
				frameIndex >= 0;
				frameIndex--
			) {
				let details = pageState.nodeFrames[frameIndex].node_deets;
				if (
					details.node_type === SelectedNodeType.Point &&
					details.parent_node_guid === element.guid &&
					(details.node_index >= element.points.length ||
						(details.node_index === element.points.length - 1 &&
							!element.closed))
				) {
					pageState.nodeFrames.splice(frameIndex, 1);
					continue;
				}
				if (
					details.node_type !== NodeType.PathPoint ||
					details.parent_node_guid !== element.guid
				) {
					continue;
				}
				let segment = element.points[details.node_parent_index];
				let nextPointIndex =
					details.node_parent_index >= element.points.length - 1
						? 0
						: details.node_parent_index + 1;
				let isActivePathPoint =
					segment !== undefined &&
					element.points[nextPointIndex] !== undefined &&
					(nextPointIndex !== 0 || element.closed) &&
					segment.steps >= details.node_index &&
					details.node_index > 0 &&
					segment.controls !== undefined &&
					segment.controls.length > 0 &&
					segment.controls.length <= 2 &&
					segment.interpolation_type !==
						RigPointInterpolationType.Linear;
				if (!isActivePathPoint)
					pageState.nodeFrames.splice(frameIndex, 1);
			}
		}
		if (element.closed) ctx.closePath();
		if (element.stroke_width > 0) ctx.stroke();
		if (element.filled && element.closed) ctx.fill();

		let selectedNode = pageState?.selectedNode;
		let isParentElement =
			(selectedNode?.node_type === SelectedNodeType.Point ||
				selectedNode?.node_type === SelectedNodeType.ControlPoint) &&
			selectedNode.parent_node_guid === element.guid;

		//debug/visual editor
		element.points.forEach((point, pointIndex) => {
			if (
				(element.show_points && !pageState?.disableAllDebugOptions) ||
				(pageState?.visualEditorEnabled &&
					isParentElement &&
					selectedNode?.node_type === SelectedNodeType.Point &&
					pointIndex === selectedNode.node_index)
			) {
				ctx.beginPath();
				let calculatedPointPosition =
					CalculatePhysicalPositionFromPhysicalPosition(
						point.point,
						elementCalculatedPosition,
						elementWorldX,
						elementWorldY,
					);
				ctx.arc(
					calculatedPointPosition.x,
					calculatedPointPosition.y,
					element.points_radius * scaleUnit,
					0,
					360,
				);
				ctx.closePath();
				ctx.fillStyle = element.points_color;
				ctx.fill();

				if (
					pageState?.visualEditorEnabled &&
					isParentElement &&
					selectedNode?.node_type === SelectedNodeType.Point &&
					pointIndex === selectedNode.node_index
				) {
					if (
						calculatedPointPosition.x !==
							pageState.selectedNodePhysicalPosition?.x ||
						calculatedPointPosition.y !==
							pageState.selectedNodePhysicalPosition.y
					) {
						console.log("up 1");
						appState.UpdatePageStateSelectedNodePhysicalPosition(
							pageId,
							calculatedPointPosition,
						);
					}
				}
			}

			let isParentPoint =
				selectedNode?.node_type === SelectedNodeType.ControlPoint &&
				selectedNode.node_parent_index === pointIndex;
			point.controls?.forEach((control, controlIndex) => {
				if (
					pageState &&
					((point.show_control_points &&
						!pageState.disableAllDebugOptions &&
						!pageState.hideAllElements) ||
						(pageState.visualEditorEnabled &&
							isParentElement &&
							isParentPoint &&
							selectedNode?.node_type ===
								SelectedNodeType.ControlPoint &&
							controlIndex === selectedNode.node_index))
				) {
					ctx.beginPath();
					let controlPoint = {
						x: point.point.x + control.x,
						y: point.point.y + control.y,
					};
					let calculatedControlPointPhysical =
						CalculatePhysicalPositionFromPhysicalPosition(
							controlPoint,
							elementCalculatedPosition,
							elementWorldX,
							elementWorldY,
						);

					ctx.arc(
						calculatedControlPointPhysical.x,
						calculatedControlPointPhysical.y,
						point.control_point_radius * scaleUnit,
						0,
						360,
					);
					ctx.closePath();
					ctx.fillStyle = point.control_point_color;
					ctx.fill();

					if (
						selectedNode?.node_type ===
							SelectedNodeType.ControlPoint &&
						controlIndex === selectedNode.node_index &&
						pageState.visualEditorEnabled &&
						isParentElement &&
						isParentPoint
					) {
						if (
							pageState.selectedNodePhysicalPosition?.x !==
								calculatedControlPointPhysical.x ||
							pageState.selectedNodePhysicalPosition.y !==
								calculatedControlPointPhysical.y
						) {
							//if I don't check whether or not it is different, then it just updates forever and causes an update loop
							appState.UpdatePageStateSelectedNodePhysicalPosition(
								pageId,
								calculatedControlPointPhysical,
							);
						}
					}
				}
			});
		});

		if (pageState && !pageState.disableAllDebugOptions) {
			if (
				element.show_position_point ||
				(pageState?.visualEditorEnabled &&
					pageState.selectedNode?.node_type ===
						SelectedNodeType.Element &&
					element.guid === pageState.selectedNode.node_guid)
			) {
				ctx.beginPath();
				ctx.arc(
					elementCalculatedPosition.x,
					elementCalculatedPosition.y,
					element.position_point_radius * scaleUnit,
					0,
					360,
				);
				ctx.closePath();
				ctx.fillStyle = element.position_point_color;
				ctx.fill();
				if (
					pageState?.visualEditorEnabled &&
					pageState.selectedNode?.node_type ===
						SelectedNodeType.Element &&
					element.guid === pageState.selectedNode.node_guid
				) {
					if (
						elementCalculatedPosition.x !==
							pageState.selectedNodePhysicalPosition?.x ||
						elementCalculatedPosition.y !==
							pageState.selectedNodePhysicalPosition.y
					) {
						appState.UpdatePageStateSelectedNodePhysicalPosition(
							pageId,
							elementCalculatedPosition,
						);
					}
				}
			}
			if (element.show_origin_point) {
				ctx.beginPath();
				ctx.arc(
					elementCalculatedOrigin.x,
					elementCalculatedOrigin.y,
					element.origin_point_radius * scaleUnit,
					0,
					360,
				);
				ctx.closePath();
				ctx.fillStyle = element.origin_point_color;
				ctx.fill();
			}
		}
	}
	function Draw() {
		frameId = requestAnimationFrame(Draw);
		const ctx = canvas.getContext("2d");
		if (!rigObject || !ctx) return;

		displayOrigin = {
			x: displayWidth / 2,
			y: displayHeight / 2,
		};
		displayShortestSide = Math.min(displayWidth, displayHeight);
		scaleUnit = displayShortestSide / 200; //fixed "grid" of 200x200 "pixels" -100 <-> +100
		let virtualRigCenter: RigVector2 = {
			x: rigObject.offsets.position.x + rigObject.transforms.position.x,
			y: rigObject.offsets.position.y + rigObject.transforms.position.y,
		};
		let physicalRigCenter: RigVector2 = {
			x: displayOrigin.x + virtualRigCenter.x * scaleUnit,
			y: displayOrigin.y + virtualRigCenter.y * scaleUnit,
		};

		ctx.lineWidth = 1;
		ctx.clearRect(0, 0, displayWidth, displayHeight);
		ctx.beginPath();
		ctx.arc(
			displayWidth / 2,
			displayHeight / 2,
			100 * scaleUnit,
			0,
			Math.PI * 2,
		);
		ctx.closePath();
		ctx.strokeStyle = "#000000";
		ctx.fillStyle = "#000000";
		ctx.fill();
		ctx.stroke();

		let totalRigRotation =
			rigObject.offsets.rotation + rigObject.transforms.rotation;
		let rigScale: RigVector2 = {
			x: rigObject.offsets.scale.x * rigObject.transforms.scale.x,
			y: rigObject.offsets.scale.y * rigObject.transforms.scale.y,
		};
		let totalRigRotationTwo =
			rigObject.offsets.rotation_two + rigObject.transforms.rotation_two;
		let rigXAxis: RigVector2 = { x: 1, y: 0 };
		let rigYAxis: RigVector2 = { x: 0, y: 1 };
		rigXAxis = RotatePhysicalPoint(rigXAxis, totalRigRotation);
		rigYAxis = RotatePhysicalPoint(rigYAxis, totalRigRotation);
		rigXAxis = ScalePhysicalPoint(rigXAxis, rigScale);
		rigYAxis = ScalePhysicalPoint(rigYAxis, rigScale);
		rigXAxis = RotatePhysicalPoint(rigXAxis, totalRigRotationTwo);
		rigYAxis = RotatePhysicalPoint(rigYAxis, totalRigRotationTwo);

		if (
			(!pageState?.disableAllDebugOptions &&
				rigObject.show_position_point) ||
			(pageState?.visualEditorEnabled &&
				pageState.selectedNode?.node_type === SelectedNodeType.Root)
		) {
			ctx.beginPath();
			ctx.arc(
				physicalRigCenter.x,
				physicalRigCenter.y,
				rigObject.position_point_radius * scaleUnit,
				0,
				360,
			);
			ctx.closePath();
			ctx.fillStyle = rigObject.position_point_color;
			ctx.fill();
			if (
				pageState?.visualEditorEnabled &&
				pageState.selectedNode?.node_type === SelectedNodeType.Root
			) {
				if (
					physicalRigCenter.x !==
						pageState.selectedNodePhysicalPosition?.x ||
					physicalRigCenter.y !==
						pageState.selectedNodePhysicalPosition.y
				) {
					appState.UpdatePageStateSelectedNodePhysicalPosition(
						pageId,
						physicalRigCenter,
					);
				}
			}
		}

		rigObject.layering_order.slice().forEach((item) => {
			if (item.type === RigLayeringOrderNodeType.Group) {
				let group = rigObject.groups.find((g) => g.id === item.id);
				if (!group || !pageState) return;
				if (
					!group.visible ||
					pageState.hideAllGroups ||
					pageState.hideAllElements
				)
					return;

				let groupRotation =
					group.offsets.rotation + group.transforms.rotation;
				let groupScale: RigVector2 = {
					x: group.offsets.scale.x * group.transforms.scale.x,
					y: group.offsets.scale.y * group.transforms.scale.y,
				};
				let groupRotationTwo =
					group.offsets.rotation_two + group.transforms.rotation_two;

				let groupCalculatedPosition =
					CalculatePhysicalPositionFromRigCenter({
						x:
							group.offsets.position.x +
							group.transforms.position.x,
						y:
							group.offsets.position.y +
							group.transforms.position.y,
					});

				let groupXAxis = { x: 1, y: 0 };
				let groupYAxis = { x: 0, y: 1 };
				groupXAxis = RotatePhysicalPoint(groupXAxis, groupRotation);
				groupYAxis = RotatePhysicalPoint(groupYAxis, groupRotation);
				groupXAxis = ScalePhysicalPoint(groupXAxis, groupScale);
				groupYAxis = ScalePhysicalPoint(groupYAxis, groupScale);
				groupXAxis = RotatePhysicalPoint(groupXAxis, groupRotationTwo);
				groupYAxis = RotatePhysicalPoint(groupYAxis, groupRotationTwo);

				//calculate the group transform_origin separately
				let calculatedGroupOrigin =
					CalculatePhysicalPositionFromRigCenter({
						x:
							group.offsets.position.x +
							group.transforms.position.x +
							group.offsets.transform_origin.x,
						y:
							group.offsets.position.y +
							group.transforms.position.y +
							group.offsets.transform_origin.y,
					});

				//final group position calculated
				groupCalculatedPosition = CalculatePointPositionWithParams(
					calculatedGroupOrigin,
					groupCalculatedPosition,
					groupRotation,
					groupScale,
					groupRotationTwo,
				);

				//apply rig transforms to origin
				calculatedGroupOrigin.x -= physicalRigCenter.x;
				calculatedGroupOrigin.y -= physicalRigCenter.y;
				calculatedGroupOrigin = RotatePhysicalPoint(
					calculatedGroupOrigin,
					totalRigRotation,
				);
				calculatedGroupOrigin = ScalePhysicalPoint(
					calculatedGroupOrigin,
					rigScale,
				);
				calculatedGroupOrigin = RotatePhysicalPoint(
					calculatedGroupOrigin,
					totalRigRotationTwo,
				);
				calculatedGroupOrigin.x += physicalRigCenter.x;
				calculatedGroupOrigin.y += physicalRigCenter.y;
				//Apply all of the rig "total" values to the group
				groupCalculatedPosition.x -= physicalRigCenter.x;
				groupCalculatedPosition.y -= physicalRigCenter.y;
				groupCalculatedPosition = RotatePhysicalPoint(
					groupCalculatedPosition,
					totalRigRotation,
				); //rotate the groups physical position with the rigs total rotation
				groupCalculatedPosition = ScalePhysicalPoint(
					groupCalculatedPosition,
					{
						x:
							rigObject.offsets.scale.x *
							rigObject.transforms.scale.x,
						y:
							rigObject.offsets.scale.y *
							rigObject.transforms.scale.y,
					},
				);
				groupCalculatedPosition = RotatePhysicalPoint(
					groupCalculatedPosition,
					totalRigRotationTwo,
				);
				groupCalculatedPosition.x += physicalRigCenter.x;
				groupCalculatedPosition.y += physicalRigCenter.y;
				const groupWorldX = {
					x: rigXAxis.x * groupXAxis.x + rigYAxis.x * groupXAxis.y,
					y: rigXAxis.y * groupXAxis.x + rigYAxis.y * groupXAxis.y,
				};
				const groupWorldY = {
					x: rigXAxis.x * groupYAxis.x + rigYAxis.x * groupYAxis.y,
					y: rigXAxis.y * groupYAxis.x + rigYAxis.y * groupYAxis.y,
				};

				let pointFrame = pageState?.nodeFrames.find((n) =>
					AreNodeFrameDetailsEqual(n.node_deets, {
						node_type: SelectedNodeType.Group,
						node_guid: group.guid,
					}),
				);
				if (
					!pointFrame ||
					pointFrame.physicalPosition.x !==
						groupCalculatedPosition.x ||
					pointFrame.physicalPosition.y !== groupCalculatedPosition.y
				) {
					appState.AddOrUpdatePageStateNodeFrame(pageId, {
						node_deets: {
							node_type: SelectedNodeType.Group,
							node_guid: group.guid,
						},
						physicalPosition: groupCalculatedPosition,
						physicalTransformOrigin: physicalRigCenter,
						worldX: groupWorldX,
						worldY: groupWorldY,
					});
				}

				rigObject.elements
					.filter((e) => e.group_id === group.id)
					.slice()
					.forEach((element, elementIndex) => {
						DrawElement(
							element,
							groupCalculatedPosition,
							groupWorldX,
							groupWorldY,
						);
					});

				if (
					!pageState.disableAllDebugOptions &&
					group.visible &&
					!pageState.hideAllGroups
				) {
					if (
						group.show_position_point ||
						(pageState?.visualEditorEnabled &&
							pageState.selectedNode?.node_type ===
								SelectedNodeType.Group &&
							group.guid === pageState.selectedNode.node_guid)
					) {
						ctx.beginPath();
						ctx.arc(
							groupCalculatedPosition.x,
							groupCalculatedPosition.y,
							group.position_point_radius * scaleUnit,
							0,
							360,
						);
						ctx.closePath();
						ctx.fillStyle = group.position_point_color;
						ctx.fill();
					}
					if (group.show_origin_point) {
						ctx.beginPath();
						ctx.arc(
							calculatedGroupOrigin.x,
							calculatedGroupOrigin.y,
							group.origin_point_radius * scaleUnit,
							0,
							360,
						);
						ctx.closePath();
						ctx.fillStyle = group.origin_point_color;
						ctx.fill();
					}
				}

				if (
					pageState?.visualEditorEnabled &&
					pageState.selectedNode?.node_type ===
						SelectedNodeType.Group &&
					group.guid === pageState.selectedNode.node_guid
				) {
					if (
						!pageState.selectedNodePhysicalPosition ||
						groupCalculatedPosition.x !==
							pageState.selectedNodePhysicalPosition.x ||
						groupCalculatedPosition.y !==
							pageState.selectedNodePhysicalPosition.y
					) {
						appState.UpdatePageStateSelectedNodePhysicalPosition(
							pageId,
							groupCalculatedPosition,
						);
					}
				}
			} else if (item.type === RigLayeringOrderNodeType.Element) {
				let elementIndex = rigObject.elements.findIndex(
					(e) => e.name === item.id,
				);
				let element = rigObject.elements[elementIndex];
				if (!element) return;
				DrawElement(element, physicalRigCenter, rigXAxis, rigYAxis);
			} else {
				return;
			}
		});

		//grid overlay
		if (gridOverlay) {
			ctx.lineWidth = 1;
			ctx.beginPath();
			//columns
			let columnCount = displayWidth / (gridColumnsAndRows.x * scaleUnit);
			for (let i = 0; i < columnCount; i++) {
				ctx.moveTo(i * (displayWidth / columnCount), 0);
				ctx.lineTo(i * (displayWidth / columnCount), displayHeight);
				ctx.moveTo(i * (displayWidth / columnCount), 0);
			}

			//rows
			let rowCount = displayHeight / (gridColumnsAndRows.y * scaleUnit);
			for (let i = 0; i < rowCount; i++) {
				ctx.moveTo(0, i * (displayHeight / rowCount));
				ctx.lineTo(displayWidth, i * (displayHeight / rowCount));
				ctx.moveTo(0, i * (displayHeight / rowCount));
			}
			ctx.closePath();
			ctx.strokeStyle = gridStrokeColor;
			ctx.stroke();
		}

		//visual editor tools & stuff
		if (
			pageState?.visualEditorEnabled &&
			pageState?.currentVisualEditorMode === VisualEditorModes.VISUAL
		) {
			if (
				pageState.selectedNode?.node_type === SelectedNodeType.Point ||
				pageState.selectedNode?.node_type ===
					SelectedNodeType.ControlPoint ||
				currentVisualEditorTool === VisualEditorTools.MOVE
			) {
				if (!pageState.selectedNodePhysicalPosition || !pageState.selectedNode) return;
				DrawMoveTool(pageState.selectedNodePhysicalPosition);
			}

			if (!pageState.selectedNodePhysicalPosition || !pageState.selectedNode) return;
			switch (currentVisualEditorTool) {
				case VisualEditorTools.ALL:
					DrawMoveTool(pageState.selectedNodePhysicalPosition, true);
					DrawRotateTool(
						pageState.selectedNodePhysicalPosition,
						false,
					);
					DrawScaleTool(
						pageState.selectedNodePhysicalPosition,
						false,
					);
					break;
				case VisualEditorTools.MOVE:
					DrawMoveTool(pageState.selectedNodePhysicalPosition);
					break;
				case VisualEditorTools.ROTATE:
					DrawRotateTool(pageState.selectedNodePhysicalPosition);
					break;
				case VisualEditorTools.SCALE:
					DrawScaleTool(pageState.selectedNodePhysicalPosition);
					break;
			}
		}
	}

	/*
	This method only plays animations without any interpolation for now.
	*/
	function PlayAnimation(animationName: string) {
		console.log("Play Animation V2");
		let animationFrameId = 0;
		let animationStartTime = Date.now();
		let lastKeyframe: RigAnimationKeyframe | undefined;

		let animation = rigObject?.animations.find(a => a.name === animationName);
		if (!animation) {
			console.error("Failed to find animation with name '" + animationName + "' inside of the loaded rig!");
			return;
		}

		let rigSnapshot = $state.snapshot(rigObject);

		function AnimationFrame() {
			if (!animation) return;
			let deltaTime = Date.now() - animationStartTime;
			console.log("AnimationFrame", deltaTime);
			animation?.keyframes.forEach((keyframe, index) => {
				if (keyframe.time_ms <= deltaTime && lastKeyframe !== keyframe) {
					//apply the modifiers because the keyframe is here or was passed.
					keyframe.modifiers.forEach((modifier, mIndex) => {
					if (modifier.target_type === "element") {
						switch (modifier.property) {
							case "visible":
								if (modifier.mode === "add") {
									console.error("Cannot add to property 'visible' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "multiply") {
									console.error("Cannot multiply with property 'visible' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "boolean") {
											element.visible = modifier.value;
										} else {
											console.error("Attempted to set 'visible' parameter with non-boolean modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "show_origin_point":
								if (modifier.mode === "add") {
									console.error("Cannot add to property 'show_origin_point' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "multiply") {
									console.error("Cannot multiply with property 'show_origin_point' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "boolean") {
											element.show_origin_point = modifier.value;
										} else {
											console.error("Attempted to set 'show_origin_point' parameter with non-boolean modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "show_position_point":
								if (modifier.mode === "add") {
									console.error("Cannot add to property 'show_position_point' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "multiply") {
									console.error("Cannot multiply with property 'show_position_point' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "boolean") {
											element.show_position_point = modifier.value;
										} else {
											console.error("Attempted to set 'show_position_point' parameter with non-boolean modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "closed":
								if (modifier.mode === "add") {
									console.error("Cannot add to property 'closed' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "multiply") {
									console.error("Cannot multiply with property 'closed' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "boolean") {
											element.closed = modifier.value;
										} else {
											console.error("Attempted to set 'closed' parameter with non-boolean modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "filled":
								if (modifier.mode === "add") {
									console.error("Cannot add to property 'filled' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "multiply") {
									console.error("Cannot multiply with property 'filled' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "boolean") {
											element.filled = modifier.value;
										} else {
											console.error("Attempted to set 'filled' parameter with non-boolean modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "fill_color":
								if (modifier.mode === "add") {
									console.error("Cannot add to property 'fill_color' as it is a string! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "multiply") {
									console.error("Cannot multiply with property 'fill_color' as it is a string! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "string") {
											element.fill_color = modifier.value;
										} else {
											console.error("Attempted to set 'fill_color' parameter with non-string modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "position.x":
								if (modifier.mode === "add") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.position.x += modifier.value;
										} else {
											console.error("Attempted to add to 'position.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.position.x *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'position.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.position.x = modifier.value;
										} else {
											console.error("Attempted to set 'position.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "position.y":
								if (modifier.mode === "add") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.position.y += modifier.value;
										} else {
											console.error("Attempted to add to 'position.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.position.y *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'position.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.position.y = modifier.value;
										} else {
											console.error("Attempted to set 'position.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "rotation":
								if (modifier.mode === "add") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.rotation += modifier.value;
										} else {
											console.error("Attempted to add to 'rotation' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.rotation *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'rotation' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.rotation = modifier.value;
										} else {
											console.error("Attempted to set 'rotation' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "scale.x":
								if (modifier.mode === "add") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.scale.x += modifier.value;
										} else {
											console.error("Attempted to add to 'scale.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.scale.x *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'scale.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.scale.x = modifier.value;
										} else {
											console.error("Attempted to set 'scale.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "scale.y":
								if (modifier.mode === "add") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.scale.y += modifier.value;
										} else {
											console.error("Attempted to add to 'scale.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.scale.y *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'scale.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.scale.y = modifier.value;
										} else {
											console.error("Attempted to set 'scale.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "rotation_two":
								if (modifier.mode === "add") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.rotation_two += modifier.value;
										} else {
											console.error("Attempted to add to 'rotation_two' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.rotation_two *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'rotation_two' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let element = rigObject?.elements.find(e => e.name === modifier.target);
										if (!element) {
											console.error("Failed to find an element with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											element.transforms.rotation_two = modifier.value;
										} else {
											console.error("Attempted to set 'rotation_two' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							default:
								console.warn("Invalid modifier property in animation '" + animation.name + "'!");
								break;
						}
					} else if (modifier.target_type === "group") {
						switch (modifier.property) {
							case "visible":
								if (modifier.mode === "add") {
									console.error("Cannot add to property 'visible' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "multiply") {
									console.error("Cannot multiply with property 'visible' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "set") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "boolean") {
											group.visible = modifier.value;
										} else {
											console.error("Attempted to set 'visible' parameter with non-boolean modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "show_origin_point":
								if (modifier.mode === "add") {
									console.error("Cannot add to property 'show_origin_point' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "multiply") {
									console.error("Cannot multiply with property 'show_origin_point' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "set") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the name '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "boolean") {
											group.show_origin_point = modifier.value;
										} else {
											console.error("Attempted to set 'show_origin_point' parameter with non-boolean modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "show_position_point":
								if (modifier.mode === "add") {
									console.error("Cannot add to property 'show_position_point' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "multiply") {
									console.error("Cannot multiply with property 'show_position_point' as it is a boolean! In animation '" + animation.name + "'.");
								} else if (modifier.mode === "set") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "boolean") {
											group.show_position_point = modifier.value;
										} else {
											console.error("Attempted to set 'show_position_point' parameter with non-boolean modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "position.x":
								if (modifier.mode === "add") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.position.x += modifier.value;
										} else {
											console.error("Attempted to add to 'position.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.position.x *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'position.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.position.x = modifier.value;
										} else {
											console.error("Attempted to set 'position.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "position.y":
								if (modifier.mode === "add") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.position.y += modifier.value;
										} else {
											console.error("Attempted to add to 'position.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.position.y *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'position.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.position.y = modifier.value;
										} else {
											console.error("Attempted to set 'position.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "rotation":
								if (modifier.mode === "add") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.rotation += modifier.value;
										} else {
											console.error("Attempted to add to 'rotation' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.rotation *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'rotation' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.rotation = modifier.value;
										} else {
											console.error("Attempted to set 'rotation' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "scale.x":
								if (modifier.mode === "add") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.scale.x += modifier.value;
										} else {
											console.error("Attempted to add to 'scale.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.scale.x *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'scale.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.scale.x = modifier.value;
										} else {
											console.error("Attempted to set 'scale.x' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "scale.y":
								if (modifier.mode === "add") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.scale.y += modifier.value;
										} else {
											console.error("Attempted to add to 'scale.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.scale.y *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'scale.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.scale.y = modifier.value;
										} else {
											console.error("Attempted to set 'scale.y' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							case "rotation_two":
								if (modifier.mode === "add") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.rotation_two += modifier.value;
										} else {
											console.error("Attempted to add to 'rotation_two' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "multiply") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.rotation_two *= modifier.value;
										} else {
											console.error("Attempted to multiply with 'rotation_two' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								} else if (modifier.mode === "set") {
									try {
										let group = rigObject?.groups.find(e => e.id === modifier.target);
										if (!group) {
											console.error("Failed to find an group with the id '" + modifier.target + "' in the loaded rig!");
											return;
										}
										if (typeof modifier.value === "number") {
											group.transforms.rotation_two = modifier.value;
										} else {
											console.error("Attempted to set 'rotation_two' parameter with non-number modifier value!");
										}
									} catch (e) {
										console.error(e);
									}
								}
								break;
							default:
								console.warn("Invalid modifier property in animation '" + animation.name + "'!");
								break;
						}
					}
					});
				if (keyframe.modifiers.length <= 0 && rigSnapshot) {
					appState.UpdatePageStateLoadedRig(pageId, rigSnapshot);
				}
				}
			});

			if (deltaTime < animation.duration_ms) {
				animationFrameId = requestAnimationFrame(AnimationFrame);
			}
		}

		animationFrameId = requestAnimationFrame(AnimationFrame);

		return () => cancelAnimationFrame(animationFrameId);
	}

	let canvasDataUrlDebounceTimer: any;
	$effect(() => {
		untrack(() => {
			//save preview render to rigObject on every change
		const rigPosition = $state.snapshot(rigObject);
		if (rigObject) {
			if (canvasDataUrlDebounceTimer)
				clearTimeout(canvasDataUrlDebounceTimer);
			canvasDataUrlDebounceTimer = setTimeout(() => {
				rigObject.previewRender = canvas.toDataURL();
				console.log("Saved rig preview");
			}, 1000);
		}
		});
		
	});

	$effect(() => {
		if (!canvas || !rigObject) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const VisualEditorDragStarted = function (e: MouseEvent) {
			e.preventDefault();
			if (e.button === 0) {
				if (isDragging || !pageState) return;
				let canvasBoundingRect = canvas.getBoundingClientRect();
				let cursorPhysicalPosition: RigVector2 = {
					x: e.clientX - canvasBoundingRect.left,
					y: e.clientY - canvasBoundingRect.top,
				};
				cursorStartPosition = cursorPhysicalPosition;

				if (!pageState.selectedNodePhysicalPosition)
					pageState.selectedNodePhysicalPosition = { x: 0, y: 0 };

				let isCursorInFreeMoveSquare =
					cursorPhysicalPosition.x >=
						pageState.selectedNodePhysicalPosition.x -
							absoluteBoxStep && //cursor.x >= box_left
					cursorPhysicalPosition.x <=
						pageState.selectedNodePhysicalPosition.x +
							absoluteBoxStep && //cursor.x <= box_right
					cursorPhysicalPosition.y >=
						pageState.selectedNodePhysicalPosition.y -
							absoluteBoxStep && //cursor.y >= box_top
					cursorPhysicalPosition.y <=
						pageState.selectedNodePhysicalPosition.y +
							absoluteBoxStep; //cursor.y <= box_bottom

				let isCursorInXAxisArrow =
					cursorPhysicalPosition.x >
						pageState.selectedNodePhysicalPosition.x +
							absoluteBoxStep && //on right side of free move box (> to prevent overlapping)
					cursorPhysicalPosition.x <=
						pageState.selectedNodePhysicalPosition.x +
							absoluteBoxStep +
							absoluteLineLength +
							absoluteArrowSideLength && //left of the very tip of the arrow
					cursorPhysicalPosition.y >=
						pageState.selectedNodePhysicalPosition.y -
							absoluteBoxStep && // below the top of the free move box
					cursorPhysicalPosition.y <=
						pageState.selectedNodePhysicalPosition.y +
							absoluteBoxStep; // above the bottom of the free move box

				let isCursorInYAxisArrow =
					cursorPhysicalPosition.x >=
						pageState.selectedNodePhysicalPosition.x -
							absoluteBoxStep && //cursor.x > left of free move box
					cursorPhysicalPosition.x <=
						pageState.selectedNodePhysicalPosition.x +
							absoluteBoxStep && // cursor.x < right of free move box
					cursorPhysicalPosition.y <
						pageState.selectedNodePhysicalPosition.y -
							absoluteBoxStep && // cursor.y above top of free move box
					cursorPhysicalPosition.y >=
						pageState.selectedNodePhysicalPosition.y -
							absoluteBoxStep -
							absoluteLineLength -
							absoluteArrowSideLength; // cursor.y below tip of y axis arrow

				function getDistanceBetweenTwoPoints(
					point: RigVector2,
					point_two: RigVector2,
				): number {
					return Math.sqrt(
						Math.pow(point_two.x - point.x, 2) +
							Math.pow(point_two.y - point.y, 2),
					);
				}
				let distanceFromCenter = getDistanceBetweenTwoPoints(
					cursorPhysicalPosition,
					pageState.selectedNodePhysicalPosition,
				);
				let rotationCircleRadius =
					currentVisualEditorTool === VisualEditorTools.ROTATE
						? absoluteRotationCircleRadius / 3
						: absoluteRotationCircleRadius;
				let rotationCircleMaxDistance =
					(currentVisualEditorTool === VisualEditorTools.ROTATE
						? 3
						: 1.5) * scaleUnit;
				let rotationCircleMinDistance =
					(currentVisualEditorTool === VisualEditorTools.ROTATE
						? -2
						: -2) * scaleUnit;
				let isCursorInRotationCircle = //pain in my fucking ass trying to hone in the distance values.
					distanceFromCenter <=
						rotationCircleRadius + rotationCircleMaxDistance &&
					distanceFromCenter >
						rotationCircleRadius + rotationCircleMinDistance;

				//console.log(isCursorInRotationCircle, distanceFromCenter, rotationCircleMaxDistance, rotationCircleMinDistance, rotationCircleRadius);

				let rotationTwoCircleRadius =
					currentVisualEditorTool === VisualEditorTools.ROTATE
						? absoluteRotationTwoCircleRadius / 2
						: absoluteRotationTwoCircleRadius;

				let rotationTwoCircleMaxDistance =
					(currentVisualEditorTool === VisualEditorTools.ROTATE
						? 3
						: 2) * scaleUnit;
				let rotationTwoCircleMinDistance =
					(currentVisualEditorTool === VisualEditorTools.ROTATE
						? -1
						: -1) * scaleUnit;

				let isCursorInRotationTwoCircle =
					distanceFromCenter <=
						rotationTwoCircleRadius +
							rotationTwoCircleMaxDistance &&
					distanceFromCenter >
						rotationTwoCircleRadius + rotationTwoCircleMinDistance;

				//console.log(isCursorInRotationTwoCircle, distanceFromCenter, rotationTwoCircleMaxDistance, rotationTwoCircleMinDistance, rotationTwoCircleRadius);

				let scaleArrowDistance =
					pageState.currentVisualEditorTool ===
					VisualEditorTools.SCALE
						? absoluteScaleArrowDistance / 3
						: absoluteScaleArrowDistance;
				let isCursorInScaleYAxisArrow =
					cursorPhysicalPosition.x >=
						pageState.selectedNodePhysicalPosition.x -
							absoluteScaleArrowSideLength &&
					cursorPhysicalPosition.x <=
						pageState.selectedNodePhysicalPosition.x +
							absoluteScaleArrowSideLength &&
					cursorPhysicalPosition.y >=
						pageState.selectedNodePhysicalPosition.y -
							scaleArrowDistance -
							absoluteScaleArrowSideLength &&
					cursorPhysicalPosition.y <=
						pageState.selectedNodePhysicalPosition.y -
							scaleArrowDistance +
							absoluteScaleArrowSideLength;

				let isCursorInScaleXAxisArrow =
					cursorPhysicalPosition.x <=
						pageState.selectedNodePhysicalPosition.x +
							scaleArrowDistance +
							absoluteScaleArrowSideLength &&
					cursorPhysicalPosition.x >=
						pageState.selectedNodePhysicalPosition.x +
							scaleArrowDistance -
							absoluteScaleArrowSideLength &&
					cursorPhysicalPosition.y <=
						pageState.selectedNodePhysicalPosition.y +
							absoluteScaleArrowSideLength &&
					cursorPhysicalPosition.y >=
						pageState.selectedNodePhysicalPosition.y -
							absoluteScaleArrowSideLength;

				function setGrabOffset() {
					grabOffset = {
						x:
							(pageState?.selectedNodePhysicalPosition?.x ?? 0) -
							cursorPhysicalPosition.x,
						y:
							(pageState?.selectedNodePhysicalPosition?.y ?? 0) -
							cursorPhysicalPosition.y,
					};
				}

				/*MOVE TOOL STUFF/ALL TOOL*/
				if (
					isCursorInFreeMoveSquare &&
					(currentVisualEditorTool === VisualEditorTools.MOVE ||
					currentVisualEditorTool === VisualEditorTools.ALL)
				) {
					setGrabOffset();
					isDragging = true;
					isRotating = false;
					lockHorizontal = false;
					lockVertical = false;
				}

				if (
					isCursorInXAxisArrow &&
					(currentVisualEditorTool === VisualEditorTools.MOVE ||
					currentVisualEditorTool === VisualEditorTools.ALL)
				) {
					setGrabOffset();
					isDragging = true;
					isRotating = false;
					lockHorizontal = true;
					lockVertical = false;
				}

				if (
					isCursorInYAxisArrow &&
					(currentVisualEditorTool === VisualEditorTools.MOVE ||
					currentVisualEditorTool === VisualEditorTools.ALL)
				) {
					setGrabOffset();
					isDragging = true;
					isRotating = false;
					lockHorizontal = false;
					lockVertical = true;
				}

				if (
					isCursorInRotationCircle ||
					isCursorInRotationTwoCircle &&
					(currentVisualEditorTool === VisualEditorTools.ROTATE ||
					currentVisualEditorTool === VisualEditorTools.ALL)
				) {
					setGrabOffset();
					isDragging = true;
					isRotating = true;
					lockHorizontal = false;
					lockVertical = false;
					rotationCircle = isCursorInRotationCircle ? "One" : "Two";
				}

				if (
					isCursorInScaleYAxisArrow || isCursorInScaleXAxisArrow &&
					(currentVisualEditorTool === VisualEditorTools.SCALE ||
					currentVisualEditorTool === VisualEditorTools.ALL)
				) {
					setGrabOffset();
					isDragging = true;
					isRotating = false;
					isScaling = true;
					lockHorizontal = false;
					lockVertical = false;
					scalingAxis = isCursorInScaleYAxisArrow ? "Y" : "X";
				}

				if (
					pageState.currentVisualEditorTool ===
					VisualEditorTools.SELECT
				) {
					rigObject.layering_order.forEach((lo, loIndex) => {
						if (lo.type === RigLayeringOrderNodeType.Element) {
							let element = rigObject.elements.find(
								(e) => e.name === lo.id,
							);
							if (!element) return;
							let elementPointsNodeFrames =
								pageState.nodeFrames.filter(
									(nf) =>
										(nf.node_deets.node_type ===
											SelectedNodeType.Point ||
											nf.node_deets.node_type ===
												NodeType.PathPoint) &&
										nf.node_deets.parent_node_guid ===
											element.guid,
								);
							if (
								IsPhysicalPointWithinElement(
									cursorPhysicalPosition,
									elementPointsNodeFrames.map((pnf) => {
										return pnf.physicalPosition;
									}),
								)
							) {
								//console.log("inside of element '" + lo.id + "'!");
								appState.UpdatePageStateSelectedNode(pageId, {
									node_type: SelectedNodeType.Element,
									node_guid: element.guid,
								});
							} else {
								//console.log("not inside of element '" + lo.id + "'!");
							}
						} else {
							if (
								pageState.currentVisualEditorSelectToolMode ===
								VisualEditorSelectToolModes.PRIORITIZE_GROUPS
							) {
								let lowestPoint = -Infinity;
								let highestPoint = Infinity;
								let mostLeftPoint = Infinity;
								let mostRightPoint = -Infinity;
								rigObject.elements
									.filter((e) => e.group_id === lo.id)
									.forEach((e, eIndex) => {
										let elementNodeFrames =
											pageState.nodeFrames.filter(
												(nf) =>
													(nf.node_deets.node_type ===
														SelectedNodeType.Point ||
														nf.node_deets
															.node_type ===
															NodeType.PathPoint) &&
													nf.node_deets
														.parent_node_guid ===
														e.guid,
											);
										elementNodeFrames.forEach((nf) => {
											//console.log($state.snapshot(nf));
											if (
												nf.physicalPosition.x <
												mostLeftPoint
											)
												mostLeftPoint =
													nf.physicalPosition.x;
											if (
												nf.physicalPosition.x >
												mostRightPoint
											)
												mostRightPoint =
													nf.physicalPosition.x;
											if (
												nf.physicalPosition.y <
												highestPoint
											)
												highestPoint =
													nf.physicalPosition.y;
											if (
												nf.physicalPosition.y >
												lowestPoint
											)
												lowestPoint =
													nf.physicalPosition.y;
										});
									});
								if (
									IsPhysicalPointWithinElement(
										cursorPhysicalPosition,
										[
											{
												x: mostLeftPoint,
												y: lowestPoint,
											}, //bottomLeft
											{
												x: mostLeftPoint,
												y: highestPoint,
											}, //topLeft
											{
												x: mostRightPoint,
												y: highestPoint,
											}, //topRight
											{
												x: mostRightPoint,
												y: lowestPoint,
											}, //bottomRight
										],
									)
								) {
									//console.log("Cursor is inside of group '" + lo.id + "'!");
									let group = rigObject.groups.find(
										(g) => g.id === lo.id,
									);
									if (group) {
										appState.UpdatePageStateSelectedNode(
											pageId,
											{
												node_type:
													SelectedNodeType.Group,
												node_guid: group.guid,
											},
										);
									}
								} else {
									//console.log("Cursor is not inside of group '" + lo.id + "'!");
								}
								//console.log(mostLeftPoint, mostRightPoint, highestPoint, lowestPoint);
							} else {
								rigObject.elements
									.filter((e) => e.group_id === lo.id)
									.forEach((e, eIndex) => {
										let elementPointsNodeFrames =
											pageState.nodeFrames.filter(
												(nf) =>
													(nf.node_deets.node_type ===
														SelectedNodeType.Point ||
														nf.node_deets
															.node_type ===
															NodeType.PathPoint) &&
													nf.node_deets
														.parent_node_guid ===
														e.guid,
											);
										if (
											IsPhysicalPointWithinElement(
												cursorPhysicalPosition,
												elementPointsNodeFrames.map(
													(pnf) => {
														return pnf.physicalPosition;
													},
												),
											)
										) {
											//console.log("Cusor is inside of element '" + e.name + "'!");
											appState.UpdatePageStateSelectedNode(
												pageId,
												{
													node_type:
														SelectedNodeType.Element,
													node_guid: e.guid,
												},
											);
										} else {
											//console.log("Cursor is not inside of element '" + e.name + "'!");
										}
									});
							}
						}
					});
				}
			} else if (e.button === 2) {
				//right click
			}
		};
		const handleVisualEditorDrag = function (e: MouseEvent) {
			e.preventDefault();
			if (!isDragging) return;
			//console.log('Dragging');
			let canvasBoundingRect = canvas.getBoundingClientRect();
			let cursorPhysicalPosition: RigVector2 = {
				x: e.clientX - canvasBoundingRect.left,
				y: e.clientY - canvasBoundingRect.top,
			};
			let virtualCursorPosition: RigVector2 = {
				x: (cursorPhysicalPosition.x - displayWidth / 2) / scaleUnit,
				y: (cursorPhysicalPosition.y - displayHeight / 2) / scaleUnit,
			};
			let fixedMouseVirtualPosition: RigVector2 = {
				x: 0,
				y: 0,
			};
			if (!pageState) return;
			let virtualRigCenter: RigVector2 = {
				x:
					rigObject.offsets.position.x +
					rigObject.transforms.position.x,
				y:
					rigObject.offsets.position.y +
					rigObject.transforms.position.y,
			};
			let physicalRigCenter: RigVector2 = {
				x: displayOrigin.x + virtualRigCenter.x * scaleUnit,
				y: displayOrigin.y + virtualRigCenter.y * scaleUnit,
			};

			function Move() {
				if (!rigObject || !pageState) return;
				let moveSelectedNode = pageState.selectedNode;
				if (!moveSelectedNode) return;
				switch (moveSelectedNode.node_type) {
					case SelectedNodeType.Root:
						if (lockHorizontal && !lockVertical) {
							rigObject.offsets.position.x =
								virtualCursorPosition.x +
								grabOffset.x / scaleUnit;
						} else if (!lockHorizontal && lockVertical) {
							rigObject.offsets.position.y =
								virtualCursorPosition.y +
								grabOffset.y / scaleUnit;
						} else {
							rigObject.offsets.position = {
								x:
									virtualCursorPosition.x +
									grabOffset.x / scaleUnit,
								y:
									virtualCursorPosition.y +
									grabOffset.y / scaleUnit,
							};
						}
						break;
					case SelectedNodeType.Group:
						let selectedGroup = rigObject.groups.find(
							(g) => g.guid === moveSelectedNode.node_guid,
						);
						if (!selectedGroup) return;
						cursorPhysicalPosition.x += grabOffset.x;
						cursorPhysicalPosition.y += grabOffset.y;
						cursorPhysicalPosition =
							CalculateNewPhysicalPositionWithParamsInversed(
								physicalRigCenter,
								cursorPhysicalPosition,
								rigObject.offsets.rotation +
									rigObject.transforms.rotation,
								{
									x:
										rigObject.offsets.scale.x *
										rigObject.transforms.scale.x,
									y:
										rigObject.offsets.scale.y *
										rigObject.transforms.scale.y,
								},
								rigObject.offsets.rotation_two +
									rigObject.transforms.rotation_two,
							);
						virtualCursorPosition = {
							x:
								(cursorPhysicalPosition.x - displayWidth / 2) /
								scaleUnit,
							y:
								(cursorPhysicalPosition.y - displayHeight / 2) /
								scaleUnit,
						};
						fixedMouseVirtualPosition = {
							x:
								virtualCursorPosition.x -
								rigObject.offsets.position.x,
							y:
								virtualCursorPosition.y -
								rigObject.offsets.position.y,
						};
						if (lockHorizontal && !lockVertical) {
							selectedGroup.offsets.position.x =
								fixedMouseVirtualPosition.x;
						} else if (!lockHorizontal && lockVertical) {
							selectedGroup.offsets.position.y =
								fixedMouseVirtualPosition.y;
						} else {
							selectedGroup.offsets.position =
								fixedMouseVirtualPosition;
						}
						break;
					case SelectedNodeType.Element:
						let selectedElement = rigObject.elements.find(
							(e) => e.guid === moveSelectedNode.node_guid,
						);
						if (!selectedElement) return;
						let group = selectedElement.group_id
							? rigObject.groups.find(
									(g) => g.id === selectedElement.group_id,
								)
							: null;

						let groupNodeFrame = group
							? pageState.nodeFrames.find((n) =>
									AreNodeFrameDetailsEqual(n.node_deets, {
										node_type: SelectedNodeType.Group,
										node_guid: group.guid,
									}),
								)
							: null;
						if (group && !groupNodeFrame) {
							console.error(
								"Element has group, but could not find group's NodeFrame inside of the pageState!",
							);
							return;
						}

						cursorPhysicalPosition.x += grabOffset.x;
						cursorPhysicalPosition.y += grabOffset.y;
						cursorPhysicalPosition =
							CalculateNewPhysicalPositionWithParamsInversed(
								/*WORKING HERE*/
								group
									? groupNodeFrame!.physicalPosition
									: physicalRigCenter,
								cursorPhysicalPosition,
								group
									? group.offsets.rotation +
											group.transforms.rotation
									: 0,
								{
									x: group
										? group.offsets.scale.x *
											group.transforms.scale.x
										: 1,
									y: group
										? group.offsets.scale.y *
											group.transforms.scale.y
										: 1,
								},
								group
									? group.offsets.rotation_two +
											group.transforms.rotation_two
									: 0,
							);
						virtualCursorPosition = {
							x:
								(cursorPhysicalPosition.x - displayWidth / 2) /
								scaleUnit,
							y:
								(cursorPhysicalPosition.y - displayHeight / 2) /
								scaleUnit,
						};
						fixedMouseVirtualPosition = {
							x:
								virtualCursorPosition.x -
								rigObject.offsets.position.x -
								rigObject.transforms.position.x -
								(group
									? group.offsets.position.x +
										group.transforms.position.x
									: 0),
							y:
								virtualCursorPosition.y -
								rigObject.offsets.position.y -
								rigObject.transforms.position.y -
								(group
									? group.offsets.position.y +
										group.transforms.position.y
									: 0),
						};
						if (lockHorizontal && !lockVertical) {
							selectedElement.offsets.position.x =
								fixedMouseVirtualPosition.x;
						} else if (!lockHorizontal && lockVertical) {
							selectedElement.offsets.position.y =
								fixedMouseVirtualPosition.y;
						} else {
							selectedElement.offsets.position =
								fixedMouseVirtualPosition;
						}

						break;
					case SelectedNodeType.Point:
						let parentElement = rigObject.elements.find(
							(e) => e.guid === moveSelectedNode.parent_node_guid,
						);
						if (!parentElement) return;
						let parentElementGroup = parentElement.group_id
							? rigObject.groups.find(
									(g) => g.id === parentElement!.group_id,
								)
							: null;
						let point =
							parentElement.points[moveSelectedNode.node_index];
						if (!point) return;

						let parentElementFrame = parentElement
							? pageState.nodeFrames.find((n) =>
									AreNodeFrameDetailsEqual(n.node_deets, {
										node_type: SelectedNodeType.Element,
										node_guid: parentElement!.guid,
									}),
								)
							: null;
						if (!parentElementFrame) return;

						cursorPhysicalPosition.x += grabOffset.x;
						cursorPhysicalPosition.y += grabOffset.y;
						cursorPhysicalPosition =
							CalculateNewPhysicalPositionWithParamsInversed(
								/*WORKING HERE*/
								parentElementFrame.physicalPosition,
								cursorPhysicalPosition,
								parentElement.offsets.rotation +
									parentElement.transforms.rotation,
								{
									x:
										parentElement.offsets.scale.x *
										parentElement.transforms.scale.x,
									y:
										parentElement.offsets.scale.y *
										parentElement.transforms.scale.y,
								},
								parentElement.offsets.rotation_two +
									parentElement.transforms.rotation_two,
							);
						virtualCursorPosition = {
							x:
								(cursorPhysicalPosition.x - displayWidth / 2) /
								scaleUnit,
							y:
								(cursorPhysicalPosition.y - displayHeight / 2) /
								scaleUnit,
						};
						fixedMouseVirtualPosition = {
							x:
								virtualCursorPosition.x -
								parentElement.offsets.position.x -
								(parentElementGroup?.offsets.position.x ?? 0) -
								rigObject.offsets.position.x,
							y:
								virtualCursorPosition.y -
								parentElement.offsets.position.y -
								(parentElementGroup?.offsets.position.y ?? 0) -
								rigObject.offsets.position.y,
						};
						if (lockHorizontal && !lockVertical) {
							point.point.x = fixedMouseVirtualPosition.x;
						} else if (!lockHorizontal && lockVertical) {
							point.point.y = fixedMouseVirtualPosition.y;
						} else {
							point.point = fixedMouseVirtualPosition;
						}
						break;
					case SelectedNodeType.ControlPoint:
						let parentElement2 = rigObject.elements.find(
							(e) => e.guid === moveSelectedNode.parent_node_guid,
						);
						if (!parentElement2) {
							console.error(
								"Unable to find parentElement of control point!",
							);
							return;
						}
						let parentElementGroup2 = parentElement2.group_id
							? rigObject.groups.find(
									(g) => g.id === parentElement2.group_id,
								)
							: null;
						let point2 =
							parentElement2.points[
								moveSelectedNode.node_parent_index
							];
						if (!point2) {
							console.error(
								"Unable to find parent point for control point!",
							);
							return;
						}

						let parentPointFrame = pageState.nodeFrames.find((n) =>
							AreNodeFrameDetailsEqual(n.node_deets, {
								node_type: SelectedNodeType.Point,
								parent_node_guid: parentElement2.guid,
								node_index: moveSelectedNode.node_parent_index,
							}),
						);
						if (!parentPointFrame) {
							console.error("Unable to find parentPointFrame!");
							return;
						}

						let parentElement2Frame = pageState.nodeFrames.find(
							(n) =>
								AreNodeFrameDetailsEqual(n.node_deets, {
									node_type: SelectedNodeType.Element,
									node_guid: parentElement2.guid,
								}),
						);
						if (!parentElement2Frame) {
							console.error(
								"Unable to find nodeFrame for parentElement2 for control point!",
							);
							return;
						}

						let controlPoint =
							point2.controls?.[moveSelectedNode.node_index];
						if (!controlPoint) {
							console.error(
								"Unable to find control point in parentPoint!",
							);
							return;
						}

						cursorPhysicalPosition.x += grabOffset.x;
						cursorPhysicalPosition.y += grabOffset.y;
						cursorPhysicalPosition =
							CalculateNewPhysicalPositionWithParamsInversed(
								parentElement2Frame.physicalPosition,
								cursorPhysicalPosition,
								parentElement2.offsets.rotation +
									parentElement2.transforms.rotation,
								{
									x:
										parentElement2.offsets.scale.x *
										parentElement2.transforms.scale.x,
									y:
										parentElement2.offsets.scale.y *
										parentElement2.transforms.scale.y,
								},
								parentElement2.offsets.rotation_two +
									parentElement2.transforms.rotation_two,
							);
						virtualCursorPosition = {
							x:
								(cursorPhysicalPosition.x - displayWidth / 2) /
								scaleUnit,
							y:
								(cursorPhysicalPosition.y - displayHeight / 2) /
								scaleUnit,
						};
						fixedMouseVirtualPosition = {
							x:
								virtualCursorPosition.x -
								point2.point.x -
								parentElement2.offsets.position.x -
								(parentElementGroup2?.offsets.position.x ?? 0) -
								rigObject.offsets.position.x,
							y:
								virtualCursorPosition.y -
								point2.point.y -
								parentElement2.offsets.position.y -
								(parentElementGroup2?.offsets.position.y ?? 0) -
								rigObject.offsets.position.y,
						};
						if (lockHorizontal && !lockVertical) {
							controlPoint.x = fixedMouseVirtualPosition.x;
						} else if (!lockHorizontal && lockVertical) {
							controlPoint.y = fixedMouseVirtualPosition.y;
						} else {
							controlPoint.x = fixedMouseVirtualPosition.x;
							controlPoint.y = fixedMouseVirtualPosition.y;
						}
						break;
					default:
						return;
				}
			}
			function Rotate() {
				if (!rigObject || !pageState) return;
				if (
					!isRotating ||
					!pageState.selectedNodePhysicalPosition ||
					!pageState.selectedNode
				)
					return;
				let rotateSelectedNode = pageState.selectedNode;
				let startVector: RigVector2 = {
					x:
						cursorStartPosition.x -
						pageState.selectedNodePhysicalPosition.x,
					y:
						cursorStartPosition.y -
						pageState.selectedNodePhysicalPosition.y,
				};
				let currentVector: RigVector2 = {
					x:
						cursorPhysicalPosition.x -
						pageState.selectedNodePhysicalPosition.x,
					y:
						cursorPhysicalPosition.y -
						pageState.selectedNodePhysicalPosition.y,
				};
				let startAngle = Math.atan2(startVector.x, startVector.y);
				let currentAngle = Math.atan2(currentVector.x, currentVector.y);
				let angleDelta = -(currentAngle - startAngle); //-output to make it so it rotates correctly with the mouse (+y = down)
				let degreesRotation = angleDelta * (180 / Math.PI);
				degreesRotation = ((degreesRotation % 360) + 360) % 360;
				switch (rotateSelectedNode.node_type) {
					case SelectedNodeType.Root:
						if (rotationCircle === "One")
							rigObject.offsets.rotation =
								(((rigObject.offsets.rotation +
									degreesRotation) %
									360) +
									360) %
								360;
						else if (rotationCircle === "Two")
							rigObject.offsets.rotation_two =
								(((rigObject.offsets.rotation_two +
									degreesRotation) %
									360) +
									360) %
								360;
						break;
					case SelectedNodeType.Group:
						let currentGroup = rigObject.groups.find(
							(g) => g.guid === rotateSelectedNode.node_guid,
						);
						if (!currentGroup) return;
						if (rotationCircle === "One")
							currentGroup.offsets.rotation =
								(((currentGroup.offsets.rotation +
									degreesRotation) %
									360) +
									360) %
								360;
						else if (rotationCircle === "Two")
							currentGroup.offsets.rotation_two =
								(((currentGroup.offsets.rotation_two +
									degreesRotation) %
									360) +
									360) %
								360;
						break;
					case SelectedNodeType.Element:
						let currentElement = rigObject.elements.find(
							(e) => e.guid === rotateSelectedNode.node_guid,
						);
						if (!currentElement) return;
						if (rotationCircle === "One")
							currentElement.offsets.rotation =
								(((currentElement.offsets.rotation +
									degreesRotation) %
									360) +
									360) %
								360;
						else if (rotationCircle === "Two")
							currentElement.offsets.rotation_two =
								(((currentElement.offsets.rotation_two +
									degreesRotation) %
									360) +
									360) %
								360;
						break;
				}
				cursorStartPosition = cursorPhysicalPosition;
			}
			function Scale() {
				if (!rigObject || !pageState) return;
				if (
					!pageState.selectedNodePhysicalPosition ||
					!isScaling ||
					(scalingAxis !== "X" && scalingAxis !== "Y")
				)
					return;
				let scaleSelectedNode = pageState.selectedNode;
				if (!scaleSelectedNode) return;
				let scaleDistance =
					scalingAxis === "X"
						? cursorPhysicalPosition.x - cursorStartPosition.x
						: cursorPhysicalPosition.y - cursorStartPosition.y;
				let scaleDelta = scaleDistance * scaleStep * scaleUnit;
				let scaleArrowDistance =
					pageState.currentVisualEditorTool ===
					VisualEditorTools.SCALE
						? absoluteScaleArrowDistance / 3
						: absoluteScaleArrowDistance;
				if (lastScaleDistance === null)
					lastScaleDistance = scaleDistance;
				switch (scaleSelectedNode.node_type) {
					case SelectedNodeType.Root:
						if (scalingAxis === "X") {
							scaleDelta =
								cursorPhysicalPosition.x <
								pageState.selectedNodePhysicalPosition.x +
									scaleArrowDistance +
									absoluteScaleArrowSideLength / 2
									? -scaleDelta
									: scaleDelta;
							if (scaleDistance < lastScaleDistance)
								rigObject.offsets.scale.x -= scaleDelta;
							if (scaleDistance > lastScaleDistance)
								rigObject.offsets.scale.x += scaleDelta;
						} else {
							scaleDelta =
								cursorPhysicalPosition.y >
								pageState.selectedNodePhysicalPosition.y -
									scaleArrowDistance -
									absoluteScaleArrowSideLength / 2
									? -scaleDelta
									: scaleDelta;
							if (scaleDistance < lastScaleDistance)
								rigObject.offsets.scale.y -= scaleDelta;
							if (scaleDistance > lastScaleDistance)
								rigObject.offsets.scale.y += scaleDelta;
						}
						lastScaleDistance = scaleDistance;
						break;
					case SelectedNodeType.Group:
						let currentGroup = rigObject.groups.find(
							(g) => g.guid === scaleSelectedNode.node_guid,
						);
						if (!currentGroup) return;
						if (scalingAxis === "X") {
							scaleDelta =
								cursorPhysicalPosition.x <
								pageState.selectedNodePhysicalPosition.x +
									scaleArrowDistance +
									absoluteScaleArrowSideLength / 2
									? -scaleDelta
									: scaleDelta;
							console.log(lastScaleDistance, scaleDistance);
							if (scaleDistance < lastScaleDistance)
								currentGroup.offsets.scale.x -= scaleDelta;
							if (scaleDistance > lastScaleDistance)
								currentGroup.offsets.scale.x += scaleDelta;
						} else {
							scaleDelta =
								cursorPhysicalPosition.y >
								pageState.selectedNodePhysicalPosition.y -
									scaleArrowDistance -
									absoluteScaleArrowSideLength / 2
									? -scaleDelta
									: scaleDelta;
							if (scaleDistance < lastScaleDistance)
								currentGroup.offsets.scale.y -= scaleDelta;
							if (scaleDistance > lastScaleDistance)
								currentGroup.offsets.scale.y += scaleDelta;
						}
						lastScaleDistance = scaleDistance;
						break;
					case SelectedNodeType.Element:
						let currentElement = rigObject.elements.find(
							(e) => e.guid === scaleSelectedNode.node_guid,
						);
						if (!currentElement) return;
						if (scalingAxis === "X") {
							scaleDelta =
								cursorPhysicalPosition.x <
								pageState.selectedNodePhysicalPosition.x +
									scaleArrowDistance +
									absoluteScaleArrowSideLength / 2
									? -scaleDelta
									: scaleDelta;
							console.log(lastScaleDistance, scaleDistance);
							if (scaleDistance < lastScaleDistance)
								currentElement.offsets.scale.x -= scaleDelta;
							if (scaleDistance > lastScaleDistance)
								currentElement.offsets.scale.x += scaleDelta;
						} else {
							scaleDelta =
								cursorPhysicalPosition.y >
								pageState.selectedNodePhysicalPosition.y -
									scaleArrowDistance -
									absoluteScaleArrowSideLength / 2
									? -scaleDelta
									: scaleDelta;
							if (scaleDistance < lastScaleDistance)
								currentElement.offsets.scale.y -= scaleDelta;
							if (scaleDistance > lastScaleDistance)
								currentElement.offsets.scale.y += scaleDelta;
						}
						lastScaleDistance = scaleDistance;
						break;
				}
			}

			switch (currentVisualEditorTool) {
				case VisualEditorTools.ALL:
					if (isDragging && !isRotating && !isScaling) {
						Move();
					} else if (isDragging && isRotating && !isScaling) {
						Rotate();
					} else if (isDragging && !isRotating && isScaling) {
						Scale();
					} else {
						return;
					}
					break;
				case VisualEditorTools.MOVE:
					Move();
					break;
				case VisualEditorTools.ROTATE:
					Rotate();
					break;
				case VisualEditorTools.SCALE:
					Scale();
					break;
				default:
					return;
			}
		};
		const handleVisualEditorDragEnded = function (e: MouseEvent) {
			e.preventDefault();
			if (!isDragging) return;
			isDragging = false;
			isRotating = false;
			isScaling = false;
			lockHorizontal = false;
			lockVertical = false;
			cursorStartPosition = { x: 0, y: 0 };
			rotationCircle = "One";
			scalingAxis = "X";
			lastScaleDistance = null;
		};
		canvas.onmousedown = pageState?.visualEditorEnabled
			? VisualEditorDragStarted
			: null;
		canvas.onmousemove = pageState?.visualEditorEnabled
			? handleVisualEditorDrag
			: null;
		canvas.onmouseup = pageState?.visualEditorEnabled
			? handleVisualEditorDragEnded
			: null;
	});

	/*Switch The selected visual editor tool back to what it was beforeselecting a point node*/
	$effect(() => {
		if (
			pageState?.selectedNode &&
			(pageState.selectedNode.node_type === SelectedNodeType.Point ||
				pageState.selectedNode.node_type ===
					SelectedNodeType.ControlPoint) &&
			pageState.currentVisualEditorTool !== VisualEditorTools.MOVE
		) {
			//force points and control points to use the move tool
			pageState.clickedOnPoint = true;
			pageState.lastVisualEditorTool = pageState.currentVisualEditorTool;
			appState.UpdatePageStateVisualEditorTool(
				pageId,
				VisualEditorTools.MOVE,
			);
			return;
		} else {
			if (!pageState?.selectedNode) return;
			if (
				pageState.clickedOnPoint &&
				pageState.selectedNode.node_type !== SelectedNodeType.Point &&
				pageState.selectedNode.node_type !==
					SelectedNodeType.ControlPoint
			) {
				pageState.clickedOnPoint = false;
				appState.UpdatePageStateVisualEditorTool(
					pageId,
					pageState.lastVisualEditorTool,
				);
			}
		}
	});
	/*Update Page State Automatically When Rig Display Settings Changed*/
	$effect(() => {
		appState.UpdatePageStateShowGridOverlay(pageId, gridOverlay);
		appState.UpdatePageStateGridColumnsAndRows(pageId, gridColumnsAndRows);
		appState.UpdatePageStateGridStrokeColor(pageId, gridStrokeColor);
		appState.UpdatePageStateVisualEditingEnabled(
			pageId,
			visualEditingEnabled,
		);
	});

	onMount(() => {
		frameId = requestAnimationFrame(Draw);
		return () => cancelAnimationFrame(frameId);
	});
</script>

<div class="display-container">
	<div class="header-container">
		{#if visualEditingEnabled}
			<div class="display-toolbar-container">
				<div class="toolbar-transform-tools">
					<button
						class="toolbar-button {currentVisualEditorTool ===
						VisualEditorTools.ALL
							? 'selected'
							: ''}"
						title="Transform Tool"
						onclick={() => {
							appState.UpdatePageStateVisualEditorTool(
								pageId,
								VisualEditorTools.ALL,
							);
							//console.log('test');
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
							class="lucide lucide-scale-3d preview-icon"
							><path d="M5 7v11a1 1 0 0 0 1 1h11" /><path
								d="M5.293 18.707 11 13"
							/><circle cx="19" cy="19" r="2" /><circle
								cx="5"
								cy="5"
								r="2"
							/></svg
						>
					</button>
					<button
						class="toolbar-button {currentVisualEditorTool ===
						VisualEditorTools.MOVE
							? 'selected'
							: ''}"
						title="Move Tool"
						onclick={() => {
							appState.UpdatePageStateVisualEditorTool(
								pageId,
								VisualEditorTools.MOVE,
							);
							//console.log('test 2');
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
							class="lucide lucide-move preview-icon"
							><path d="M12 2v20" /><path
								d="m15 19-3 3-3-3"
							/><path d="m19 9 3 3-3 3" /><path
								d="M2 12h20"
							/><path d="m5 9-3 3 3 3" /><path
								d="m9 5 3-3 3 3"
							/></svg
						>
					</button>
					<button
						class="toolbar-button {currentVisualEditorTool ===
						VisualEditorTools.ROTATE
							? 'selected'
							: ''}"
						title="Rotate Tool"
						onclick={() => {
							appState.UpdatePageStateVisualEditorTool(
								pageId,
								VisualEditorTools.ROTATE,
							);
							//console.log('test 3');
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
							class="lucide lucide-refresh-cw preview-icon"
							><path
								d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"
							/><path d="M21 3v5h-5" /><path
								d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"
							/><path d="M8 16H3v5" /></svg
						>
					</button>
					<button
						class="toolbar-button {currentVisualEditorTool ===
						VisualEditorTools.SCALE
							? 'selected'
							: ''}"
						title="Scale Tool"
						onclick={() => {
							appState.UpdatePageStateVisualEditorTool(
								pageId,
								VisualEditorTools.SCALE,
							);
							//console.log('test 4');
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
							class="lucide lucide-scaling preview-icon"
							><path
								d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"
							/><path d="M14 15H9v-5" /><path
								d="M16 3h5v5"
							/><path d="M21 3 9 15" /></svg
						>
					</button>
					<button
						class="toolbar-button {currentVisualEditorTool ===
						VisualEditorTools.SELECT
							? 'selected'
							: ''}"
						title="Select Tool"
						onclick={() => {
							appState.UpdatePageStateVisualEditorTool(
								pageId,
								VisualEditorTools.SELECT,
							);
							console.log("Select tool left clicked");
						}}
						onauxclick={(e: MouseEvent) => {
							if (e.button === 2) {
								//right click
								showSelectToolContextMenu = true;
								lastCursorPositionAfterRightClick = {
									x: e.clientX,
									y: e.clientY,
								};
								console.log("Select tool right clicked!");
							}
						}}
					>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="24"
							height="24"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							class="lucide lucide-mouse-pointer-click preview-icon"
							><path d="M14 4.1 12 6" /><path
								d="m5.1 8-2.9-.8"
							/><path d="m6 12-1.9 2" /><path
								d="M7.2 2.2 8 5.1"
							/><path
								d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"
							/></svg
						>
					</button>
				</div>
				<div class="toolbar-divider"></div>
				<div class="toolbar-edit-modes">
					<button
						class="toolbar-button {pageState?.currentVisualEditorMode ===
						VisualEditorModes.VISUAL
							? 'selected'
							: ''}"
						title="Visual Mode"
						onclick={() => {
							appState.UpdatePageStateVisualEditorMode(
								pageId,
								VisualEditorModes.VISUAL,
							);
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
							class="lucide lucide-vector-polygon preview-icon"
							><path d="m12.828 4.813 5.344 2.375" /><path
								d="m15.769 18.153 3.461-8.306"
							/><path d="m5.687 14.074 7.625 4.852" /><path
								d="M9.772 5.579 5.228 11.42"
							/><circle cx="11" cy="4" r="2" /><circle
								cx="15"
								cy="20"
								r="2"
							/><circle cx="20" cy="8" r="2" /><circle
								cx="4"
								cy="13"
								r="2"
							/></svg
						>
					</button>
					<button
						class="toolbar-button {pageState?.currentVisualEditorMode ===
						VisualEditorModes.MINIMAL
							? 'selected'
							: ''}"
						title="Minimal Mode"
						onclick={() => {
							appState.UpdatePageStateVisualEditorMode(
								pageId,
								VisualEditorModes.MINIMAL,
							);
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
							class="lucide lucide-squares-unite preview-icon"
							><path
								d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3a1 1 0 0 0 1 1h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-3a1 1 0 0 0-1-1z"
							/></svg
						>
					</button>
				</div>
			</div>
		{/if}
		<button
			class="display-settings-button"
			aria-label="display preview settings"
			onclick={() => {
				showSettingsPanel = !showSettingsPanel;
			}}
		>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				width="24"
				height="24"
				viewBox="0 0 24 24"
				fill="none"
				stroke="#000000"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				class="lucide lucide-settings preview-icon"
				><path
					d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"
				/><circle cx="12" cy="12" r="3" /></svg
			>
		</button>
	</div>

	<div class="screen-container">
		<canvas
			id="rig-display"
			bind:this={canvas}
			bind:clientWidth={displayWidth}
			bind:clientHeight={displayHeight}
			width={displayWidth}
			height={displayHeight}
		></canvas>
	</div>

	{#if showSettingsPanel}
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="display-settings-container"
			onclick={() => {
				showSettingsPanel = false;
			}}
		>
			<div
				class="display-settings-inner-panel"
				onclick={(e) => e.stopPropagation()}
			>
				<div class="inner-panel-header">
					<p class="header-label">Display Settings</p>
					<button
						class="settings-close-button"
						onclick={() => (showSettingsPanel = false)}
					>
						X
					</button>
				</div>
				<Boolean label="Grid Overlay" bind:value={gridOverlay} />
				<VectorTwo
					label="Grid ColumnsxRows"
					bind:value={gridColumnsAndRows}
					tooltip="How much the columns or rows are repeated every X units."
					minX={1}
					minY={1}
				/>
				<Color label="Grid Stroke Color" bind:value={gridStrokeColor} />
				<Boolean
					label="Visual Editing"
					bind:value={visualEditingEnabled}
				/>
				<Text label="Animation Name" valueToShow={animationName} onValueChanged={(value) => {
					animationName = value;
				}} currentErrors={[]}/>
				<button onclick={() => {
					PlayAnimation(animationName);
					showSettingsPanel = false;
				}}>Play Animation</button>
			</div>
		</div>
	{/if}

	{#if showSelectToolContextMenu}
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="context-menu-bg-click-absorb"
			onclick={() => {
				showSelectToolContextMenu = false;
			}}
		></div>
		<div
			class="select-tool-context-menu"
			style="left: {lastCursorPositionAfterRightClick.x}px; top: {lastCursorPositionAfterRightClick.y}px;"
		>
			<button
				class={pageState?.currentVisualEditorSelectToolMode ===
				VisualEditorSelectToolModes.PRIORITIZE_GROUPS
					? "current"
					: ""}
				onclick={() => {
					if (!pageState) return;
					appState.UpdatePageStateVisualEditorSelectToolCurrentMode(
						pageId,
						VisualEditorSelectToolModes.PRIORITIZE_GROUPS,
					);
					showSelectToolContextMenu = false;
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
					class="lucide lucide-group preview-icon"
					><path d="M3 7V5c0-1.1.9-2 2-2h2" /><path
						d="M17 3h2c1.1 0 2 .9 2 2v2"
					/><path d="M21 17v2c0 1.1-.9 2-2 2h-2" /><path
						d="M7 21H5c-1.1 0-2-.9-2-2v-2"
					/><rect width="7" height="5" x="7" y="7" rx="1" /><rect
						width="7"
						height="5"
						x="10"
						y="12"
						rx="1"
					/></svg
				>
				Prioritize Groups
			</button>
			<button
				class={pageState?.currentVisualEditorSelectToolMode ===
				VisualEditorSelectToolModes.PRIORITIZE_ELEMENTS
					? "current"
					: ""}
				onclick={() => {
					if (!pageState) return;
					appState.UpdatePageStateVisualEditorSelectToolCurrentMode(
						pageId,
						VisualEditorSelectToolModes.PRIORITIZE_ELEMENTS,
					);
					showSelectToolContextMenu = false;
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
					class="lucide lucide-triangle preview-icon"
					><path
						d="M13.73 4a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"
					/></svg
				>
				Prioritize Elements
			</button>
		</div>
	{/if}
</div>

<style>
	.display-container {
		width: 100%;
		height: 100%;
		background-color: #d9d9d9;
		background-size: cover;
		display: flex;
		flex-direction: column;
		background-image: linear-gradient(45deg, #9c9b9b 25%, transparent 25%),
			linear-gradient(-45deg, #9c9b9b 25%, transparent 25%),
			linear-gradient(45deg, transparent 75%, #9c9b9b 75%),
			linear-gradient(-45deg, transparent 75%, #9c9b9b 75%);
		background-size: 40px 40px;
		position: relative;
		box-sizing: border-box;
		padding-top: 5px;
	}

	.header-container {
		display: flex;
		align-items: center;
		padding-left: 5px;
	}

	.display-toolbar-container {
		width: fit-content;
		height: 35px;
		background-color: var(--bg);
		border-radius: 8px;
		display: flex;
		flex-direction: row;
		align-items: center;
		position: relative;
		flex-wrap: nowrap;
		padding: 10px;
		z-index: 2;

		.toolbar-divider {
			width: 1px;
			height: 75%;
			background-color: var(--text-muted);
			margin-left: 8px;
		}

		.toolbar-button {
			height: 100%;
			display: flex;

			svg {
				stroke: var(--text);
			}

			&.selected svg {
				stroke: var(--primary);
			}
		}

		.toolbar-transform-tools,
		.toolbar-edit-modes {
			display: flex;
			gap: 8px;
		}
		.toolbar-edit-modes {
			margin-left: 8px;
		}
	}

	.display-settings-button {
		margin-left: auto;
		margin-right: 5px;
		top: 5px;
		cursor: pointer;
		z-index: 3;
	}
	.display-settings-container {
		position: absolute;
		width: 100%;
		height: 100%;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;

		.display-settings-inner-panel {
			width: 70%;
			height: 80%;
			border-radius: 12px;
			background-color: var(--bg-light);
			z-index: 3;
			min-width: 250px;

			.inner-panel-header {
				display: flex;
				justify-content: center;
				position: relative;

				.settings-close-button {
					position: absolute;
					left: calc(100% - 2ch);
					cursor: pointer;
				}
			}
		}
	}

	.screen-container {
		padding: 10px;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
	}

	#rig-display {
		width: 100%;
		height: 100%;
		margin-bottom: 25px;
		aspect-ratio: 1;
		z-index: 1;
		position: absolute;
		padding: inherit;
	}

	.context-menu-bg-click-absorb {
		position: absolute;
		width: 100%;
		height: 100%;
		z-index: 2;
	}

	.select-tool-context-menu {
		position: fixed;
		z-index: 3;
		display: flex;
		flex-direction: column;
		background-color: var(--bg);
		border-radius: 8px;
		padding: 5px;
		padding-top: 0;
		align-items: start;

		button {
			color: var(--text);
			display: flex;
			gap: 5px;
			margin-top: 5px;

			svg {
				stroke: var(--text);
			}
		}

		button.current {
			color: var(--secondary);
		}
	}
</style>