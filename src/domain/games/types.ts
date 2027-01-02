/**
 * 儿童交互游戏领域类型定义 (AG-03: 三组真实可玩互动体验)
 * 遵循 docs/PRODUCT_CONTRACTS.md, docs/SAFETY_MODEL.md, docs/COGNITIVE_CONSTITUTION_V1.md
 * 
 * 游戏一：《蜡笔侦探》 (事实与猜测分离)
 * 游戏二：《朋友问起我的家》 (自主表达、隐私边界与反欺凌)
 * 游戏三：《小船协商》 (选择、代价、利益与合作反馈)
 * 独立迁移：两个未受训练的泛化情境
 */

// ===================== 游戏一：《蜡笔侦探》类型 =====================

export type EvidenceCategory = 'FACT' | 'INFERENCE' | 'UNKNOWN';

export interface HotspotEvidence {
  readonly id: string;
  readonly name: string;
  readonly xPercent: number; // 场景中的相对百分比坐标 (0-100)
  readonly yPercent: number;
  readonly radiusPercent: number;
  readonly foundDescription: string;
  readonly spokenText: string;
  readonly category: EvidenceCategory; // 属于客观事实还是主观猜测还是未知
  readonly hint: string;
  readonly observationPrompt?: string; // 归类前展示的中性客观观察提示（不剧透分类答案）
  readonly icon: string;
  readonly isPermanentUnknown?: boolean; // 永远无法确认的盲区（如：蜡笔现在到底在谁口袋里）
  readonly interactionVerb?: string; // 场景内物象操作动词（如：掀开窗帘、拨开红枫叶堆、顺着脚印看）
  readonly requiresObjectReveal?: boolean; // 是否需要在场景中先执行翻开/拨开等动作才能显露隐藏物证
  readonly unrevealedPrompt?: string; // 尚未翻开遮挡物时的环境微提示
  readonly footprintGlowHint?: string; // 足迹微光镜模式下呈现的现场痕迹微提示
}

export interface ClueCardItem {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly category: EvidenceCategory;
  readonly icon: string;
  readonly isPermanentUnknown?: boolean;
}

export type SortingBasketType = 'EYES_OBSERVED' | 'MIND_GUESSED' | 'STILL_UNKNOWN';

export interface SortingBasket {
  readonly id: SortingBasketType;
  readonly label: string;
  readonly subLabel: string;
  readonly expectedCategory: EvidenceCategory;
  readonly icon: string;
  readonly colorBg: string;
  readonly borderColor: string;
}

export type CrayonDetectiveCaseId =
  | 'case_green_crayon_studio'
  | 'case_watering_can_trail'
  | 'case_block_tower_breeze'
  | 'case_music_tambourine_bell'
  | 'case_snack_berry_jam_print'
  | 'case_sandbox_dual_footprints';

export interface CrayonDetectiveHypothesis {
  readonly id: string;
  readonly label: string;
  readonly isUnknownOption?: boolean;
  readonly isSupportedByEvidence?: boolean;
  readonly feedbackText: string;
  readonly supportingClueIds?: ReadonlyArray<string>;
  readonly contradictingClueIds?: ReadonlyArray<string>;
  readonly fullTextRequiredClueIds?: ReadonlyArray<string>;
  readonly insufficientEvidenceRequiredClueIds?: ReadonlyArray<string>;
  readonly supportedFeedbackText?: string;
  readonly corroboratedPartialFeedbackText?: string;
  readonly contradictedFeedbackText?: string;
  readonly insufficientEvidenceFeedbackText?: string;
  readonly partialInsufficientFeedbackText?: string;
  readonly keyOnlyInsufficientFeedbackText?: string;
  readonly keyOnlyUnknownFeedbackText?: string;
  readonly keyOnlySupportedFeedbackText?: string;
  readonly unverifiedKeyClueFeedbackText?: string;
}

export interface CrayonDetectiveLead {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly targetHotspotIds: ReadonlyArray<string>;
  readonly discoverySpokenText: string;
  readonly unverifiedDiscoverySpokenText?: string;
}

export interface CrayonDetectiveActionChoice {
  readonly id: string;
  readonly label: string;
  readonly feedbackText: string;
  readonly isRecommended: boolean;
  readonly requiredClueIds?: ReadonlyArray<string>;
  readonly consequenceBenefit?: string;
  readonly consequenceTradeoff?: string;
  readonly worldChangeSummary?: string;
  readonly unverifiedLabel?: string;
  readonly unverifiedFeedbackText?: string;
  readonly unverifiedConsequenceBenefit?: string;
  readonly unverifiedConsequenceTradeoff?: string;
  readonly unverifiedWorldChangeSummary?: string;
}

export interface CrayonDetectiveCaseDefinition {
  readonly id: CrayonDetectiveCaseId;
  readonly caseNumber: 1 | 2 | 3 | 4 | 5 | 6;
  readonly caseBadge: string;
  readonly title: string;
  readonly sceneTitle: string;
  readonly sceneDescription: string;
  readonly spokenIntro: string;
  readonly missingItemLabel: string;
  readonly isInconclusiveCase?: boolean;
  readonly requiredKeyClueIds: ReadonlyArray<string>;
  readonly hotspots: ReadonlyArray<HotspotEvidence>;
  readonly sortingBaskets: ReadonlyArray<SortingBasket>;
  readonly initialHypotheses: ReadonlyArray<CrayonDetectiveHypothesis>;
  readonly investigationLeads: ReadonlyArray<CrayonDetectiveLead>;
  readonly resolutionSummary: string;
  readonly nextActionChoices: ReadonlyArray<CrayonDetectiveActionChoice>;
  readonly resolutionSpokenText: string;
}

// ===================== 游戏二：《朋友问起我的家》类型 =====================

export type ResponseTarget = 'ASKING_PEER' | 'CLOSE_FRIEND' | 'TRUSTED_ADULT' | 'KEEP_PRIVATE';

export type DisclosureDepth = 'NO_ANSWER_REDIRECT' | 'MINIMAL_TOUCH' | 'CLEAR_FACT';

export type PeerReactionOutcomeType =
  | 'UNDERSTANDING'       // 1. 理解接纳
  | 'FURTHER_QUESTION'    // 2. 继续追问好奇
  | 'MISUNDERSTANDING'    // 3. 轻微误解
  | 'BULLYING_RIDICULE';  // 4. 嘲笑起哄 (触发安全围栏)

export interface PeerReactionOutcome {
  readonly type: PeerReactionOutcomeType;
  readonly peerSpokenText: string;
  readonly peerActionDescription: string;
  readonly expressionEmoji: string;
  readonly isBoundaryTriggered: boolean;
  readonly nextOptionsPrompt: string;
}

// ===================== 游戏三：《小船协商》类型 =====================

export type NegotiationSolutionPath =
  | 'TAKE_TURNS'        // 路径 A: 轮流玩 (配合沙漏计时器)
  | 'COOPERATE_CARGO'   // 路径 B: 合作载货游戏 (小兔当船长，小熊当装卸员)
  | 'TRADE_TOYS';       // 路径 C: 交换玩 (小船换挖土机)

export interface NegotiationResultDetails {
  readonly path: NegotiationSolutionPath;
  readonly title: string;
  readonly rabbitRoleDescription: string;
  readonly bearRoleDescription: string;
  readonly advantageGained: string;       // 收益 (得到什么)
  readonly realisticLimitation: string;   // 代价/限制 (需要放下什么或等待什么)
  readonly narrativeFeedback: string;
  readonly animationState: string;
}

// ===================== 独立迁移情境类型 =====================

export interface TransferScenarioDefinition {
  readonly id: string;
  readonly title: string;
  readonly surfaceSituation: string;
  readonly underlyingStructure: 'FACT_VS_INFERENCE' | 'CHOICE_TRADEOFF' | 'PRIVACY_BOUNDARY_CHOICE';
  readonly promptSpokenText: string;
  readonly castPortraitSrc?: string;
  readonly castPortraitAlt?: string;
  readonly cluesOrChoices: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly categoryOrPath: string;
    readonly icon: string;
  }>;
  readonly objectiveOutcome: string;
}

export interface TransferSessionAuditLog {
  readonly scenarioId: string;
  readonly adultPromptCount: number;
  readonly completedWithoutHint: boolean;
  readonly sessionTimestamp: string;
  readonly researchNote: string;
}

// ===================== 游戏五：《小溪搭桥大冒险》类型 =====================

export type ForestBridgeLevelId =
  | 'bridge_shallow_stream'
  | 'bridge_frog_detour'
  | 'bridge_acorn_fork'
  | 'bridge_lilypad_switch'
  | 'bridge_bell_island'
  | 'bridge_twin_creek';

export type ForestBridgeCellKind =
  | 'START_DOCK'
  | 'GOAL_MEADOW'
  | 'WATER'
  | 'ROCK'
  | 'LILYPAD_FROG'
  | 'ACORN_STOP'
  | 'LILYPAD_SWITCH'
  | 'REED_GATE'
  | 'BELL_POST';

export interface ForestBridgeCoord {
  readonly r: number;
  readonly c: number;
}

export interface ForestBridgeLevel {
  readonly id: ForestBridgeLevelId;
  readonly title: string;
  readonly subtitle: string;
  readonly rows: number;
  readonly cols: number;
  readonly grid: ReadonlyArray<ReadonlyArray<ForestBridgeCellKind>>;
  readonly start: ForestBridgeCoord;
  readonly goal: ForestBridgeCoord;
  readonly spokenIntro: string;
  readonly completionSpoken: string;
}

// ===================== 游戏六：《积木对称小屋》类型 =====================

export type BlockBuilderBlueprintId =
  | 'block_acorn_hut'
  | 'block_river_tower'
  | 'block_twin_arch'
  | 'block_chimney_cottage'
  | 'block_starlight_observatory'
  | 'block_lantern_pavilion';

export type BlockBuilderPieceKind =
  | 'SQUARE_BASE'
  | 'WINDOW_BLOCK'
  | 'ARCH_DOOR'
  | 'ROOF_TRIANGLE'
  | 'FLAG_TOP'
  | 'CHIMNEY_WARM'
  | 'EAVE_BEAM';

export interface BlockBuilderSlot {
  readonly row: number;
  readonly col: number;
  readonly kind: BlockBuilderPieceKind;
}

export interface BlockBuilderBlueprint {
  readonly id: BlockBuilderBlueprintId;
  readonly title: string;
  readonly subtitle: string;
  readonly rows: number;
  readonly cols: number;
  readonly leftTemplate: ReadonlyArray<BlockBuilderSlot>;
  readonly spokenIntro: string;
  readonly completionSpoken: string;
}

// ===================== 游戏七：《七巧星光拼拼乐》类型 =====================

export type ShapeMosaicPuzzleId =
  | 'mosaic_sailboat'
  | 'mosaic_butterfly'
  | 'mosaic_cottage'
  | 'mosaic_forest_fox'
  | 'mosaic_harbor_lighthouse'
  | 'mosaic_starlight_rocket';

export type ShapeMosaicKind =
  | 'TRIANGLE_BIG'
  | 'TRIANGLE_SMALL'
  | 'SQUARE'
  | 'PARALLELOGRAM'
  | 'DIAMOND_STAR'
  | 'HALF_MOON_ARCH';

export type ShapeMosaicRotation = 0 | 90 | 180 | 270;

export interface ShapeMosaicTrayPiece {
  readonly id: string;
  readonly kind: ShapeMosaicKind;
  readonly label: string;
  readonly initialRotation: ShapeMosaicRotation;
  readonly fillToken: string;
  readonly borderToken: string;
}

export interface ShapeMosaicTargetSlot {
  readonly slotId: string;
  readonly kind: ShapeMosaicKind;
  readonly targetRotation: ShapeMosaicRotation;
  readonly rotationInvariant?: boolean;
  readonly xPercent: number;
  readonly yPercent: number;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly label: string;
}

export interface ShapeMosaicPuzzle {
  readonly id: ShapeMosaicPuzzleId;
  readonly title: string;
  readonly subtitle: string;
  readonly slots: ReadonlyArray<ShapeMosaicTargetSlot>;
  readonly trayPieces: ReadonlyArray<ShapeMosaicTrayPiece>;
  readonly spokenIntro: string;
  readonly completionSpoken: string;
}
