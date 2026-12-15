export interface RigVector2 {
    x: number;
    y: number;
};

export const RigPointInterpolationType = {
    Linear: 'Linear',
    QuadraticBezierCurve: 'Quadratic',
    CubicBezierCurve: 'Cubic'
} as const;
export type RigPointInterpolationType =
    (typeof RigPointInterpolationType)[keyof typeof RigPointInterpolationType];

export interface LiveTransforms {
    position: RigVector2;
    rotation: number;
    scale: RigVector2;
    rotation_two: number;
};

export interface RigPoint {
    point: RigVector2;
    interpolation_type: RigPointInterpolationType;
    controls?: RigVector2[]; //for the interpolation
    steps: number;
    show_control_points: boolean;
    control_point_color: string;
    control_point_radius: number;
};
export const RigPointParameters = {
    position_x: 'position.x',
    position_y: 'position.y',
    interpolation_type: 'interpolation_type',
    steps: 'steps'
} as const;
export type RigPointParameters = (typeof RigPointParameters)[keyof typeof RigPointParameters];
export const RigControlPointParameters = {
    position_x: 'position.x',
    position_y: 'position.y'
} as const;
export type RigControlPointParameters = (typeof RigControlPointParameters)[keyof typeof RigControlPointParameters];

export interface RigElement {
    name: string;
    guid: string; //cannot change once imported. Generated upon import and is "runtime" only.
    group_id?: string;
    visible: boolean;
    show_position_point: boolean;
    position_point_color: string;
    position_point_radius: number;
    show_origin_point: boolean;
    origin_point_color: string;
    origin_point_radius: number;
    show_points: boolean;
    points_color: string;
    points_radius: number;
    offsets: {
        position: RigVector2;
        rotation: number;
        scale: RigVector2;
        rotation_two: number;
        transform_origin: RigVector2;
    };
    transforms: LiveTransforms;
    points: RigPoint[];
    closed: boolean;
    filled: boolean;
    fill_color: string;
    stroke_color: string;
    stroke_width: number;
};
export const RigElementParameters = {
    visible: 'visible',
    show_position_point: 'show_position_point',
    position_point_color: 'position_point_color',
    position_point_radius: 'position_point_radius',
    show_origin_point: 'show_origin_point',
    origin_point_color: 'origin_point_color',
    origin_point_radius: 'origin_point_radius',
    offsets_position_x: 'offsets.position.x',
    offsets_position_y: 'offsets.position.y',
    offsets_rotation: 'offsets.rotation',
    offsets_scale_x: 'offsets.scale.x',
    offsets_scale_y: 'offsets.scale.y',
    offsets_rotation_two: 'offsets.rotation_two',
    position_x: 'position.x',
    position_y: 'position.y',
    rotation: 'rotation',
    scale_x: 'scale.x',
    scale_y: 'scale.y',
    rotation_two: 'rotation_two',
    closed: 'closed',
    filled: 'filled',
    fill_color: 'fill_color',
    stroke_color: 'stroke_color'
} as const;
export type RigElementParameters = (typeof RigElementParameters)[keyof typeof RigElementParameters];

export function CreateDefaultRigElement(numberToUse: number, groupId?: string, overides?: Partial<RigElement>) {
    return {
        name: 'New_Element_' + numberToUse.toString(),
        guid: crypto.randomUUID(),
        group_id: groupId ?? "",
        visible: true,
        show_position_point: false,
        position_point_color: '#00fc22',
        position_point_radius: 1.5,
        show_origin_point: false,
        origin_point_color: '#ed6f26',
        origin_point_radius: 1.5,
        show_points: false,
        points_color: '#03e3fc',
        points_radius: 1.5,
        offsets: {
            position: {
                x: 0,
                y: 0
            },
            rotation: 0,
            scale: {
                x: 1,
                y: 1
            },
            rotation_two: 0,
            transform_origin: {
                x: 0,
                y: 0
            }
        },
        transforms: {
            position: {
                x: 0,
                y: 0
            },
            rotation: 0,
            scale: {
                x: 1,
                y: 1
            },
            rotation_two: 0
        },
        points: [
            {
                point: {
                    x: 0,
                    y: 0
                },
                interpolation_type: RigPointInterpolationType.Linear,
                controls: [],
                steps: 20,
                show_control_points: false,
                control_point_color: '#ed263a',
                control_point_radius: 1.5
            }
        ],
        fill_color: '#FFFFFF',
        stroke_color: '#FFFFFF',
        closed: true,
        filled: true,
        stroke_width: 1
    };
}


export interface RigGroup {
    id: string;
    guid: string; //cannot change once imported. Generated upon import and is "runtime" only.
    visible: boolean;
    show_position_point: boolean;
    position_point_color: string;
    position_point_radius: number;
    show_origin_point: boolean;
    origin_point_color: string;
    origin_point_radius: number;
    offsets: {
        position: RigVector2;
        rotation: number;
        scale: RigVector2;
        rotation_two: number;
        transform_origin: RigVector2;
    };
    transforms: LiveTransforms;
};
export const RigGroupParameters = {
    visible: 'visible',
    show_position_point: 'show_position_point',
    position_point_color: 'position_point_color',
    position_point_radius: 'position_point_radius',
    show_origin_point: 'show_origin_point',
    origin_point_color: 'origin_point_color',
    origin_point_radius: 'origin_point_radius',
    offsets_position_x: 'offsets.position.x',
    offsets_position_y: 'offsets.position.y',
    offsets_rotation: 'offsets.rotation',
    offsets_scale_x: 'offsets.scale.x',
    offsets_scale_y: 'offsets.scale.y',
    offsets_rotation_two: 'offsets.rotation_two',
    position_x: 'position.x',
    position_y: 'position.y',
    rotation: 'rotation',
    scale_x: 'scale.x',
    scale_y: 'scale.y',
    rotation_two: 'rotation_two',

} as const;
export type RigGroupParameters = (typeof RigGroupParameters)[keyof typeof RigGroupParameters];

export function CreateDefaultRigGroup(numberToUse: number, overrides?: Partial<RigGroup>) {
    return {
        id: 'New_Group_' + numberToUse,
        guid: crypto.randomUUID(),
        visible: true,
        show_position_point: false,
        position_point_color: "#49c998",
        position_point_radius: 1.5,
        show_origin_point: false,
        origin_point_color: "#4d49c9",
        origin_point_radius: 1.5,
        offsets: {
            position: {
                x: 0,
                y: 0
            },
            rotation: 0,
            scale: {
                x: 1,
                y: 1
            },
            rotation_two: 0,
            transform_origin: {
                x: 0,
                y: 0
            }
        },
        transforms: {
            position: {
                x: 0,
                y: 0
            },
            rotation: 0,
            scale: {
                x: 1,
                y: 1
            },
            rotation_two: 0
        },
        ...overrides
    };
}



export interface RigEnum {
    id: string;
    allowed_values: (string | boolean | number)[];
};
export interface RigState {
    state: string; // value of state enum to use
};

export const RigStateRuleComparisonType = {
    equal_to: '==',
    not_equal_to: '!=',
    less_or_equal_to: '<=',
    greater_or_equal_to: '>=',
    less_than: '<',
    greater_than: '>'
} as const;
export type RigStateRuleComparisonType = (typeof RigStateRuleComparisonType)[keyof typeof RigStateRuleComparisonType];
export type RigStateRuleWhenTrigger = {
    target: string;
    target_type: 'root';
    property: RigParameters;
    comparison: RigStateRuleComparisonType;
    value: string | number | boolean;
    required: boolean;
} |
{
    target: string;
    target_type: 'device';
    property: DeviceParameters;
    comparison: RigStateRuleComparisonType;
    value: string | number | boolean;
    required: boolean;
} |
{
    target: string;
    target_type: 'group';
    property: RigGroupParameters;
    comparison: RigStateRuleComparisonType;
    value: string | number | boolean;
    required: boolean;
} |
{
    target: string;
    target_type: 'element';
    property: RigElementParameters;
    comparison: RigStateRuleComparisonType;
    value: string | number | boolean;
    required: boolean;
};


export interface RigStateRule {
    when: RigStateRuleWhenTrigger[];
    state: RigState;
    priority: number; // state rule with the highest priority and all values true happens/takes over.
};



export const RigEventTriggerType = {
    //battery
    On_Charging_Started: "battery.chargingStarted",
    On_Charging_Ended: "battery.chargingEnded",
    //bluetooth
    On_Other_Device_Connected: "bluetooth.otherDeviceConnected", //other Helix
    On_Other_Device_Disconnected: "bluetooth.otherDeviceDisconnected", //other Helix
    On_User_Device_Connected: "bluetooth.userDeviceConnected",
    On_User_Device_Disconnected: "bluetooth.userDeviceDisconnected",
    //vision
    On_Face_Detected: "vision.faceDetected",
    On_Face_Recognized: "vision.faceRecognized",
    On_Face_Lost: "vision.faceLost",
    //voice & assistant
    On_Wake_Word: "voice.wakeWordDetected",
    On_Valid_Voice_Command: "voice.validVoiceCommand",
    On_Unknown_Voice_Command: "voice.unknownVoiceCommand",
    On_Listening_Started: "voice.listeningStarted",
    On_Listening_Ended: "voice.listeningEnded",
    On_Speaking_Started: "voice.speakingStarted",
    On_Speaking_Ended: "voice.speakingEnded",
    On_Thinking_Started: "assistant.thinkingStarted",
    On_Thinking_Ended: "assistant.thinkingEnded",
    //states & rig
    On_State_Entered: "state.entered",
    On_State_Exited: "state.exited",
    On_Anim_Finished: "rig.animFinished",
    //motions
    On_Bumped: "motion.bumped",
    //screen/display
    On_Tapped: "screen.tapped",
    On_Long_Press: "screen.longPress",
    On_Double_Tapped: "screen.doubleTapped",
    On_Triple_Tapped: "screen.tripleTapped",
    On_Drag: "screen.dragStarted",
    On_Drag_End: "screen.dragEnded",
    On_Swiped: "screen.swiped",
    On_Wake: "screen.wake",
    On_Sleep: "screen.sleep",
    //media
    On_Media_Resumed: "media.resumed",
    On_Media_Paused: "media.paused",
    On_Media_Next: "media.next",
    On_Media_Previous: "media.previous",
    On_Media_Volume_Changed: "media.volumeChanged",
    //phone settings
    On_Notification_Received: "phone.notification",
    On_Call_Incoming: "phone.callIncoming",
    On_Call_Answered: "phone.callAnswered",
    On_Call_Declined: "phone.callDeclined",
    On_DND_Enabled: "phone.dndEnabled",
    On_DND_Disabled: "phone.dndDisabled",
    On_Airplane_Mode_Enabled: "phone.airplaneEnabled",
    On_Airplane_Mode_Disabled: "phone.airplaneDisabled",
    On_Flashlight_Enabled: "phone.flashlightEnabled",
    On_Flashlight_Disabled: "phone.flashlightDisabled",
    On_WiFi_Connected: "phone.wifiConnected",
    On_WiFi_Disconnected: "phone.wifiDisconnected",
    On_Gesture_Detected: "gestures.detected",
    //system
    On_System_Init: "system.init",
    On_System_Error: "system.error",
} as const;
export type RigEventTriggerType = (typeof RigEventTriggerType)[keyof typeof RigEventTriggerType];
export const RigEventModeType = {
    Set: 'set',
    Add: 'add',
    Multiply: 'multiply',
    play_animation: 'play_animation',
    play_animation_random: 'play_animation_random',
    set_state: 'set_state'
} as const;
export type RigEventModeType =
    (typeof RigEventModeType)[keyof typeof RigEventModeType];



export const RigIfBusyActionType = {
    queue: 'queue',
    interrupt: 'interrupt',
    skip: 'skip'
} as const;
export type RigIfBusyActionType = (typeof RigIfBusyActionType)[keyof typeof RigIfBusyActionType];



export type RigModifier =
    {
        target_type: 'root';
        target?: never;
        parameter: RigParameters;
        mode: 'set' | 'add' | 'multiply';
        value: number;
    } |
    {
        target_type: 'group';
        target: string;
        parameter: RigGroupParameters;
        mode: 'set' | 'add' | 'multiply';
        value: number | boolean;
    } |
    {
        target_type: 'element';
        target: string;
        parameter: RigElementParameters;
        mode: 'set' | 'add' | 'multiply';
        value: number | boolean;
    }


export type RigAction =
    {
        mode: 'modify';
        modifier: RigModifier;
    } |
    {
        mode: 'play_animation';
        animation_id: string;
        if_busy: RigIfBusyActionType;
    } |
    {
        mode: 'play_animation_random';
        animation_group_id: string;
        if_busy: RigIfBusyActionType;
    };



export interface RigEvent {
    on: RigEventTriggerType[]; // list of all events to subscribe to like: 'chargingStarted'
    when?: RigStateRuleWhenTrigger[]; // run the "do" when the event is triggered and the when is true.
    do: RigAction[];
};

export const RigLayeringOrderNodeType = {
    Group: 'group',
    Element: 'element'
} as const;
export type RigLayeringOrderNodeType = (typeof RigLayeringOrderNodeType)[keyof typeof RigLayeringOrderNodeType];



export interface RigActionGroupModifier {
    target: string; //id of group
    target_type: 'group';
    mode: 'set' | 'add' | 'multiply';
    property: RigGroupParameters;
    value: number;
}
export interface RigActionElementModifier {
    target: string; //name of element
    target_type: 'element';
    mode: 'set' | 'add' | 'multiply';
    property: RigElementParameters;
    value: number | string | boolean;
}


export interface RigPoseState {
    id: string;
    modifiers: (RigActionGroupModifier | RigActionElementModifier)[];
};
export interface RigPose {
    states: RigPoseState[];
};



export interface RigAnimationKeyframe {
    time_ms: number; //point in animation timeline to run
    modifiers: (RigActionGroupModifier | RigActionElementModifier)[];
}
export interface RigAnimation {
    name: string;
    guid: string;
    anim_group_id: string;
    duration_ms: number;
    loop: boolean;
    keyframes: RigAnimationKeyframe[];
};
export const CreateDefaultRigAnimation = (numberToUse: number, groupId: string, overrides: Partial<RigAnimation> = {}): RigAnimation => {
    return {
        name: overrides.name ?? "New_Animation_" + numberToUse,
        guid: overrides.guid ?? crypto.randomUUID(),
        duration_ms: overrides.duration_ms ?? 1000,
        anim_group_id: overrides.anim_group_id ?? groupId ?? "",
        loop: overrides.loop ?? false,
        keyframes: overrides.keyframes ?? []
    };
};

export interface RigAnimationGroup {
    id: string;
    guid: string; //cannot change once imported. Generated upon import and is "runtime" only.
};



export const HardwareSensors = {
    Accelerometer: 'accel',
    Gyro: 'gyro',
    GPS: 'gps',
    Haptic: 'haptic_motor',
    Thermal: 'thermal',
    Camera: 'camera',
    TOF: 'time_of_flight_distance',
    Environment: 'environment',
    CO2: 'co2',
    Magnometer: 'magnometer',
    AmbientLight: 'ambient_light'
} as const;
export type HardwareSensors = (typeof HardwareSensors)[keyof typeof HardwareSensors];




export const RigParameters = {
    position_x: 'position.x',
    position_y: 'position.y',
    rotation: 'rotation',
    scale_x: 'scale.x',
    scale_y: 'scale.y',
    rotation_two: 'rotation_two'
} as const;
export type RigParameters = (typeof RigParameters)[keyof typeof RigParameters];

export const DeviceParameters = {
    battery_percent: 'battery.percent',
    battery_is_charging: 'battery.isCharging',
    battery_is_full: 'battery.isFull',
    bluetooth_is_enabled: 'bluetooth.isEnabled',
    bluetooth_is_user_device_connected: 'bluetooth.isUserDeviceConnected',
    bluetooth_is_other_device_connected: 'bluetooth.isOtherDeviceConnected',
    vision_is_face_detected: 'vision.isFaceDetected',
    vision_is_face_recognized: 'vision.isFaceRecognized',
    voice_is_listening: 'voice.isListening',
    voice_is_speaking: 'voice.isSpeaking',
    assistant_is_thinking: 'assistant.isThinking',
    rig_state: 'rig.state',
    rig_is_playing_animation: 'rig.isPlayingAnimation',
    motion_is_shaking: 'motion.isShaking',
    motion_tilt_x: 'motion.tilt.x',
    motion_tilt_y: 'motion.tilt.y',
    motion_pitch: 'motion.pitch',
    motion_roll: 'motion.roll',
    motion_heading: 'motion.heading',
    motion_rotation_rate_x: 'motion.rotation.rate.x',
    motion_rotation_rate_y: 'motion.rotation.rate.y',
    motion_rotation_rate_z: 'motion.rotation.rate.z',
    motion_accel_x: 'motion.accel.x',
    motion_accel_y: 'motion.accel.y',
    motion_accel_z: 'motion.accel.z',
    motion_intensity: 'motion.intensity',
    motion_is_still: 'motion.isStill',
    motion_facing_direction: 'motion.facingDirection', //enum up, down, left, right, front, back.
    gps_speed_mph: 'motion.speed.mph',
    gps_speed_kph: 'motion.speed.kph',
    gps_longitude: 'gps.longitude',
    gps_latitude: 'gps.latitude',
    screen_is_touching: 'screen.isTouching',
    screen_is_dragging: 'screen.isDragging',
    screen_is_awake: 'screen.isAwake',
    media_is_playing: 'media.isPlaying',
    media_is_muted: 'media.isMuted',
    phone_is_call_incoming: 'phone.isCallIncoming',
    phone_is_call_active: 'phone.isCallActive',
    phone_is_dnd_enabled: 'phone.isDNDEnabled',
    phone_is_airplane_mode_enabled: 'phone.isAirplaneModeEnabled',
    phone_is_flashlight_enabled: 'phone.isFlashlightEnabled',
    phone_is_wifi_connected: 'phone.isWifiConnected',
    gesture_is_gesture_detected: 'gesture.isGestureDetected',
    gesture_current_gesture: 'gesture.gesture',
    system_is_initializing: 'system.isInitializing',
    system_is_error: 'system.isError',
    system_is_battery_saver_enabled: 'system.isBatterySaverEnabled',
    system_is_car_mode_enabled: 'system.isCarModeEnabled',
    system_is_wifi_enabled: 'system.isWifiEnabled',
    system_is_vision_enabled: 'system.isVisionEnabled',
    system_is_dnd_enabled: 'system.isDNDEnabled', //on device do not disturb.
} as const;
export type DeviceParameters = (typeof DeviceParameters)[keyof typeof DeviceParameters];




export type RigBinding =
    {
        target: string;
        target_type: 'root';
        parameter: RigParameters;
        input_parameter: DeviceParameters | RigParameters | RigGroupParameters | RigElementParameters;
        factor: number;
        min: number;
        max: number;
    } |
    {
        target: string;
        target_type: 'group';
        parameter: RigGroupParameters;
        input_parameter: DeviceParameters | RigParameters | RigGroupParameters | RigElementParameters;
        factor: number;
        min: number;
        max: number;
    } |
    {
        target: string;
        target_type: 'element';
        parameter: RigElementParameters;
        input_parameter: DeviceParameters | RigParameters | RigGroupParameters | RigElementParameters;
        factor: number;
        min: number;
        max: number;
    };




export const RigPointInterpolationTypeEnum: RigEnum = Object.freeze({
    id: "interpolation_type",
    allowed_values: [
        "Linear",
        "Cubic",
        "Quadratic"
    ]
});

export interface RigObject {
    name: string;
    rig_version: string; //the version of the rig itself
    rig_structure_version: string; //the version of the rig data structure it uses.
    author: string;
    author_link: string;
    last_updated_utc: string;
    show_position_point: boolean;
    position_point_color: string;
    position_point_radius: number;
    offsets: {
        // essentially the initial "offsets" of the rig. The initial values everything else is based off of.
        position: RigVector2;
        rotation: number;
        scale: RigVector2;
        rotation_two: number;
    };
    transforms: LiveTransforms;
    layering_order: {
        type: RigLayeringOrderNodeType; // whether or not the item is a group or element
        id: string; // id of group or element
    }[];
    elements: RigElement[];
    groups: RigGroup[];
    default_state: RigState;
    state_enum: RigEnum;
    state_rules: RigStateRule[];
    events: RigEvent[];
    poses: RigPose[];
    animation_groups: RigAnimationGroup[];
    animations: RigAnimation[];
    sensors: {
        required: HardwareSensors[];
        optional: HardwareSensors[];
    };
    bindings: RigBinding[];
    previewRender: string; //the canvas converted to a data url.
}
export const RigObjectParameters = {
    name: 'name',
    offsets_position_x: 'offsets.position.x',
    offsets_position_y: 'offsets.position.y',
    offsets_rotation: 'offsets.rotation',
    offsets_scale_x: 'offsets.scale.x',
    offsets_scale_y: 'offsets.scale.y',
    offsets_rotation_two: 'offsets.rotation_two',
    position_x: 'position.x',
    position_y: 'position.y',
    rotation: 'rotation',
    scale_x: 'scale.x',
    scale_y: 'scale.y',
    rotation_two: 'rotation_two',
    disable_all_debug_options: 'disabled_all_debug_options',
    hide_all_elements: 'hide_all_elements',
    hide_all_groups: 'hide_all_groups',
    show_position_point: 'show_position_point',
    position_point_color: 'position_point_color',
    position_point_radius: 'position_point_radius'
} as const;
export type RigObjectParameters = (typeof RigObjectParameters)[keyof typeof RigObjectParameters];

export const createDefaultRigObject = (overrides: Partial<RigObject> = {}): RigObject => {
    let rigObject = {
        name: "New Rig",
        rig_version: "1.0.0",
        rig_structure_version: "2.8",
        author: "Unknown",
        author_link: "",
        last_updated_utc: new Date().toISOString(),
        show_position_point: false,
        position_point_color: "#049133",
        position_point_radius: 1.5,
        offsets: {
            position: { x: 0, y: 0 },
            rotation: 0,
            scale: { x: 1, y: 1 },
            rotation_two: 0,
        },
        transforms: {
            position: { x: 0, y: 0 },
            rotation: 0,
            scale: { x: 1, y: 1 },
            rotation_two: 0,
        },
        layering_order: [],
        elements: [],
        groups: [],
        default_state: {
            state: "Default"
        },
        state_enum: {
            id: "state_enum",
            allowed_values: [
                "Default"
            ]
        },
        state_rules: [],
        events: [],
        poses: [],
        animation_groups: [],
        animations: [],
        sensors: {
            required: [],
            optional: []
        },
        bindings: [],
        previewRender: "",
        ...overrides,
    };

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

    rigObject.animations.forEach((animation) => {
        animation.guid = crypto.randomUUID();
    });

    rigObject.animation_groups.forEach((animationGroup) => {
        animationGroup.guid = crypto.randomUUID();
    });

    return rigObject;
};

//It would be best if I could dynamically check every field from the given rig object against a completed rig object.
//Or else I will have to manually check most fields and update this method everytime the rig structure changes.

export function ValidateRigObject(rigObject: RigObject): { valid: boolean, error_message: string } {

    Object.entries(rigObject).forEach((entry, entryIndex) => {



        if (typeof entry[1] === "string") {
            if (!entry[1]) return { valid: false, error_message: "Rig parameter '" + entry[0] + "' is empty!" };
        }
    });

    return {
        valid: false,
        error_message: "Not Implemented."
    };
}


export const NodeType = {
    Root: 'Root',
    Group: 'Group',
    Element: 'Element',
    Point: 'Point',
    ControlPoint: 'ControlPoint',
    PathPoint: 'PathPoint',
    None: 'None'
} as const;
export type NodeType = (typeof NodeType)[keyof typeof NodeType];

export const SelectedNodeType = {
    Root: 'Root',
    Group: 'Group',
    Element: 'Element',
    Point: 'Point',
    ControlPoint: 'ControlPoint',
    None: 'None'
} as const;
export type SelectedNodeType = (typeof SelectedNodeType)[keyof typeof SelectedNodeType];
export type SelectedNode = {
    node_type: "Root";
} |
{
    node_guid: string;
    node_type: "Group" | "Element";
} |
{
    parent_node_guid: string;
    node_type: "Point";
    node_index: number;
} |
{
    parent_node_guid: string; //element node guid
    node_type: "ControlPoint";
    node_parent_index: number; //point index
    node_index: number; //control point index
};

export type PathPointNode = {
    parent_node_guid: string;
    node_type: "PathPoint";
    node_parent_index: number;
    node_index: number;
};

export type NodeFrameDetails = SelectedNode | PathPointNode;

export function AreNodeFrameDetailsEqual(a: NodeFrameDetails, b: NodeFrameDetails): boolean {
    if (a.node_type !== b.node_type) return false;
    switch (a.node_type) {
        case "Root":
            return true;
        case "Group":
        case "Element":
            return b.node_type === a.node_type && a.node_guid === b.node_guid;
        case "Point":
            return b.node_type === a.node_type &&
                a.parent_node_guid === b.parent_node_guid &&
                a.node_index === b.node_index;
        case "ControlPoint":
        case "PathPoint":
            return b.node_type === a.node_type &&
                a.parent_node_guid === b.parent_node_guid &&
                a.node_parent_index === b.node_parent_index &&
                a.node_index === b.node_index;
        default:
            return false;
    }
}

export interface NodeFrame {
    node_deets: NodeFrameDetails;
    physicalPosition: RigVector2;
    physicalTransformOrigin: RigVector2;
    worldX: RigVector2;
    worldY: RigVector2;

}

export function RemoveKeysFromObject(obj: any, keysToRemove: string[]): any {
    if (obj === null || typeof obj !== "object") {
        return obj;
    }
    if (Array.isArray(obj)) {
        return obj.map(item => RemoveKeysFromObject(item, keysToRemove));
    }
    const finishedObj: Record<string, any> = {};
    Object.keys(obj).forEach((key) => {
        if (keysToRemove.includes(key)) {
            return;
        }
        const field = obj[key];
        if (typeof field === "object" && field !== null) {
            finishedObj[key] = RemoveKeysFromObject(field, keysToRemove);
        } else {
            finishedObj[key] = field;
        }
    });
    return finishedObj;
}

export function GetNameIdForElementPoint(elementName: string, pointIndex: number) {
    return (elementName + "_PIndex_" + pointIndex);
}

export function GetNameIdForControlPoint(elementName: string, pointIndex: number, controlPointIndex: number) {
    return (elementName + "_PIndex_" + pointIndex + "_PIndex_" + controlPointIndex);
}

export function GetNameIdForPathPoint(elementName: string, pointIndex: number, pathPointIndex: number) {
    return (elementName + "_PIndex_" + pointIndex + "_PIndex_" + pathPointIndex);
}