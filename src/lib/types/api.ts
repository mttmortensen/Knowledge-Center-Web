// Mirrors the API's C# models exactly (Program.cs sets PropertyNamingPolicy = null,
// so JSON keys are PascalCase, not camelCase).

export interface Domain {
	DomainId: number;
	DomainName: string;
	DomainDescription: string;
	DomainStatus: string;
	CreatedAt: string;
	LastUsed: string;
	LastUpdated: string;
	IsArchived: boolean;
	ArchivedAt: string | null;
}

export interface DomainWithKNs extends Domain {
	KnowledgeNodes: KnowledgeNodeInline[];
}

export interface DomainUpdateInput {
	DomainName?: string;
	DomainDescription?: string;
	DomainStatus?: string;
}

export interface KnowledgeNodeInline {
	Id: number;
	Title: string;
	NodeType: string;
	ConfidenceLevel: number;
	Status: string;
	CreatedAt: string;
	LastUpdated: string;
	IsArchived: boolean;
	ArchivedAt: string | null;
}

export interface KnowledgeNode {
	Id: number;
	Title: string;
	DomainId: number;
	NodeType: string;
	Description: string;
	ConfidenceLevel: number;
	Status: string;
	CreatedAt: string;
	LastUpdated: string;
	IsArchived: boolean;
	ArchivedAt: string | null;
}

export interface KnowledgeNodeWithLogs extends KnowledgeNode {
	Logs: LogEntryInline[];
	/** Tracking meta data. Missing in demo mode's node payload. */
	Ticks?: KnowledgeNodeTicks;
}

export interface KnowledgeNodeUpdateInput {
	Title?: string;
	Description?: string;
	Status?: string;
	NodeType?: string;
	ConfidenceLevel?: number;
	DomainId?: number;
}

export interface LogEntryInline {
	LogId: number;
	Title?: string;
	Content: string;
	EntryDate: string;
}

export interface LogEntry {
	LogId: number;
	NodeId: number;
	EntryDate: string;
	Title?: string;
	Content: string;
	Tags: Tag[];
}

export interface LogEntryCreateInput {
	NodeId: number;
	Title?: string;
	Content: string;
	TagIds: number[];
}

export interface LogEntryUpdateInput {
	Title?: string;
	Content?: string;
}

export interface ActionItem {
	Id: number;
	KnowledgeNodeId: number;
	ActionText: string;
	Status: string;
	CreatedAt: string;
	CompletedAt?: string | null;
	/** Note on what happened after the action was closed; kept if it's reopened. */
	FollowUp?: string | null;
}

export interface ActionItemCreateInput {
	KnowledgeNodeId: number;
	ActionText: string;
}

export interface ActionItemUpdateInput {
	ActionText?: string;
}

export interface RecentAction extends ActionItem {
	KnowledgeNodeTitle: string;
}

export interface Tag {
	TagId: number;
	Name: string;
}

/** A tag as GET /tags lists it: with how many log entries carry it. */
export interface TagListItem extends Tag {
	UsageCount: number;
}

/** Who is signed in (GET /auth/me). */
export interface Me {
	Username: string;
	IsDemo: boolean;
}

/** A WebAuthn ceremony: Options go to the browser, CeremonyId comes back with the result. */
export interface PasskeyCeremony<T> {
	CeremonyId: string;
	Options: T;
}

export interface PasskeyDevice {
	PasskeyId: number;
	Name: string | null;
	CreatedAt: string;
	LastUsedAt: string | null;
	/** The passkey this session signed in with. */
	IsCurrent: boolean;
}

export interface SetupCode {
	Code: string;
	ExpiresAt: string;
}

/** A key another app (Syllabus) uses to sign in to the API as you. */
export interface ConnectedApp {
	ApiKeyId: number;
	Name: string;
	/** The key's last 4 characters; the key itself is shown only once, when it's made. */
	Hint: string;
	CreatedAt: string;
	LastUsedAt: string | null;
}

export interface CreatedApiKey {
	ApiKey: ConnectedApp;
	Key: string;
}

export interface ApiErrorBody {
	message?: string;
}

export interface CtpDayCount {
	Date: string;
	Count: number;
}

export interface EntityCounts {
	Total: number;
	Active: number;
	Archived: number;
}

export interface LogEntryStats {
	Total: number;
	WithTitle: number;
	WithoutTitle: number;
}

export interface ActionStats {
	Total: number;
	Open: number;
	Completed: number;
}

export interface TagStats {
	Total: number;
}

export interface LogStreak {
	CurrentStreak: number;
	LongestStreak: number;
	LastEntryDate: string | null;
}

export interface TagCount {
	TagId: number;
	Name: string;
	Count: number;
}

export interface Stats {
	Domains: EntityCounts;
	KnowledgeNodes: EntityCounts;
	LogEntries: LogEntryStats;
	Actions: ActionStats;
	Tags: TagStats;
	LogStreak: LogStreak;
	ActionStreak: LogStreak;
	CtpByDay: CtpDayCount[];
	ActionsByDay: CtpDayCount[];
	TopTags: TagCount[];
}

// === Tracking ===
// Focus timers (pomodoro style) run against a Knowledge Node, and Ticks: one
// per tick-off, as many a day as you like (each saved timer can add one).

export type TrackingSessionStatus = 'Running' | 'Paused' | 'Completed' | 'Cancelled';

/** One focus timer. FocusedSeconds/RemainingSeconds are live while it's open. */
export interface TrackingSession {
	SessionId: number;
	NodeId: number;
	NodeTitle: string;
	DomainId: number;
	DomainName: string;
	Status: TrackingSessionStatus;
	PlannedMinutes: number;
	StartedAt: string;
	PausedAt: string | null;
	PausedSeconds: number;
	EndedAt: string | null;
	FocusedSeconds: number;
	Note: string | null;
	/** Open sessions only: seconds left of PlannedMinutes, 0 once it's up. */
	RemainingSeconds: number | null;
	IsPlannedTimeUp: boolean;
}

export interface TrackingCheckIn {
	CheckInId: number;
	NodeId: number;
	NodeTitle: string;
	DomainId: number;
	DomainName: string;
	/** yyyy-MM-dd */
	Day: string;
	Note: string | null;
	CreatedAt: string;
	/** The timer whose saving made this Tick (deleting the timer deletes it); null when ticked by hand. */
	SessionId?: number | null;
}

/** All-time tracking on a node, from GET /knowledge-nodes/{id}. */
export interface KnowledgeNodeTicks {
	/** Every Tick; a node can be ticked many times a day. */
	Ticks: number;
	/** Distinct days with a Tick. */
	TickDays?: number;
	TicksToday?: number;
	TickedToday: boolean;
	LastTick: string | null;
	CurrentStreak: number;
	LongestStreak: number;
	/** Completed focus timers. */
	FocusSessions: number;
	FocusMinutes: number;
	TimerOpen: boolean;
}

export interface TrackingNodeSummary {
	NodeId: number;
	NodeTitle: string;
	DomainId: number;
	DomainName: string;
	/** In a season: Focus, Passive or Outside. */
	Role: SeasonStatsRole | null;
	From: string;
	To: string;
	DaysInRange: number;
	/** Every Tick in the range; a node can be ticked many times a day. */
	Ticks?: number;
	/** Distinct days with a Tick. */
	CheckInDays: number;
	/** 0-100: share of DaysInRange the node was ticked off. */
	Consistency: number;
	CheckInDates: string[];
	LastCheckIn: string | null;
	CurrentStreak: number;
	LongestStreak: number;
	FocusSessions: number;
	FocusMinutes: number;
	LastFocusAt: string | null;
	Sessions: TrackingSession[] | null;
}

export interface SeasonTracking {
	CheckIns: number;
	FocusSessions: number;
	FocusMinutes: number;
	TrackedDays: number;
	/** 0-100: share of focus minutes spent on nodes in Focus domains. */
	FocusMinutesShare: number;
	Nodes: TrackingNodeSummary[];
}

// === Learn ===
// EntryType / QuestionStatus / AnswersEntryId are derived by the API from
// Source on every read; the client re-derives them live with src/lib/learn/parse.ts.

export type LearnEntryType = 'note' | 'image' | 'code' | 'question' | 'followup';

export interface LearnSession {
	SessionId: number;
	Title: string;
	Topic: string | null;
	NodeId: number | null;
	NodeTitle: string | null;
	CreatedAt: string;
	UpdatedAt: string;
	EntryCount: number;
	OpenQuestionCount: number;
}

export interface LearnEntry {
	EntryId: number;
	SessionId: number;
	Position: number;
	Source: string;
	CreatedAt: string;
	UpdatedAt: string;
	EntryType: LearnEntryType;
	QuestionStatus: 'open' | 'answered' | null;
	AnswersEntryId: number | null;
	/** The log made from this entry; null once that log is deleted. */
	LogId: number | null;
}

export interface LearnSessionDetails extends LearnSession {
	Entries: LearnEntry[];
}

export interface LearnSessionCreateInput {
	Title: string;
	Topic?: string;
	NodeId?: number;
}

/** Only supplied fields change. Empty Topic clears it; NodeId 0 unlinks the node. */
export interface LearnSessionUpdateInput {
	Title?: string;
	Topic?: string;
	NodeId?: number;
}

export interface LearnEntryCreateInput {
	Source: string;
	/** Insert directly above this entry; omit to append. */
	BeforeEntryId?: number;
}

export interface LearnOpenQuestion {
	EntryId: number;
	SessionId: number;
	SessionTitle: string;
	Source: string;
	CreatedAt: string;
}

// Seasons: time-boxed focus periods. Domains in a season are Focus or Passive;
// domains left out are resting. Stats is null until the season has started.

export type SeasonStatus = 'Planned' | 'Active' | 'Ended';
export type SeasonRole = 'Focus' | 'Passive';
/** Stats also list domains that got work without being in the season. */
export type SeasonStatsRole = SeasonRole | 'Outside';

export interface Season {
	SeasonId: number;
	Name: string;
	Intention: string | null;
	Status: SeasonStatus;
	/** Date only, "YYYY-MM-DD". */
	PlannedStart: string;
	PlannedEnd: string;
	StartedAt: string | null;
	EndedAt: string | null;
	Reflection: string | null;
	OverloadReason: string | null;
	CreatedAt: string;
	UpdatedAt: string;
	FocusCount: number;
	PassiveCount: number;
	DaysPlanned: number;
	/** Null until the season has started. */
	DaysElapsed: number | null;
	/** Only set while Active; 0 once PlannedEnd has passed. */
	DaysRemaining: number | null;
	/** Active and past PlannedEnd. Seasons never end on their own. */
	IsOverdue: boolean;
}

export interface SeasonDomain {
	DomainId: number;
	DomainName: string;
	Role: SeasonRole;
	Note: string | null;
	IsArchived: boolean;
}

export interface SeasonActivityTotals {
	Logs: number;
	ActionsCreated: number;
	ActionsCompleted: number;
	LearnSessions: number;
	LearnEntries: number;
	/** Every Tick in the season. Missing from seasons that ended before Ticks were scored. */
	Ticks?: number;
}

export interface SeasonDomainStats {
	DomainId: number;
	DomainName: string;
	Role: SeasonStatsRole;
	Logs: number;
	ActionsCreated: number;
	ActionsCompleted: number;
	LearnEntries: number;
	/** Ticks (Tracking), each one counted. Missing from seasons that ended before Ticks were scored. */
	Ticks?: number;
	/** Logs + completed actions + Learn entries + Ticks. */
	Score: number;
}

export interface SeasonNodeStats extends SeasonDomainStats {
	NodeId: number;
	Title: string;
}

export interface SeasonStats {
	From: string;
	To: string;
	ActiveDays: number;
	/** 0-100: share of scored activity that landed in Focus domains. */
	FocusShare: number;
	Totals: SeasonActivityTotals;
	/** Focus first, then Passive, then Outside; season domains are listed even at zero. */
	ByDomain: SeasonDomainStats[];
	/** Every node with scored work, highest score first. */
	TopKnowledgeNodes: SeasonNodeStats[];
	UnfiledLearnEntries: number;
	/** Missing from seasons that ended before Tracking existed. */
	Tracking?: SeasonTracking;
}

export interface SeasonDetails extends Season {
	Domains: SeasonDomain[];
	Stats: SeasonStats | null;
}

export interface SeasonCreateInput {
	Name: string;
	Intention?: string;
	PlannedStart: string;
	PlannedEnd: string;
}

/** Only supplied fields change. Empty Intention or Reflection clears it. */
export interface SeasonUpdateInput {
	Name?: string;
	Intention?: string;
	PlannedStart?: string;
	PlannedEnd?: string;
	Reflection?: string;
}

export interface SeasonDomainInput {
	DomainId: number;
	Role: SeasonRole;
	Note?: string;
}

export interface SeasonOverloadAck {
	ChallengeToken: string;
	Phrase?: string;
	Reason?: string;
}

export interface SeasonOverloadRequirements {
	ConfirmLabel: string;
	/** When set, the typed phrase must match it (case and spacing don't matter). */
	Phrase: string | null;
	/** When above zero, the reason must be at least this long. */
	ReasonMinLength: number;
	ReasonPrompt: string | null;
	WaitSeconds: number;
	WaitRemainingSeconds: number;
}

/** 409 body from PUT /seasons/{id}/domains when the lineup has more than two Focus domains. */
export interface SeasonOverloadWarning {
	Warning: 'FocusOverload';
	Level: number;
	FocusCount: number;
	FocusDomains: string[];
	Title: string;
	Message: string;
	Consequences: string[];
	Suggestion: string;
	Requires: SeasonOverloadRequirements;
	ChallengeToken: string;
	ChallengeExpiresAt: string;
	/** Set when an ack was sent but didn't satisfy Requires. */
	AckError: string | null;
}
