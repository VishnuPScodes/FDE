import { lazy, Suspense } from 'react';
import type { ComponentType } from 'react';
import type { LevelMeta } from '../../lib/content-loader';

interface WorkspaceProps { level: LevelMeta; hintsUsed: number; onPassed: () => void }
type Load = () => Promise<{ default: ComponentType<WorkspaceProps> }>;

const LOADERS = {
  python: () => import('../PythonWorkspace'),
  sql: () => import('../SqlWorkspace'),
  shell: () => import('../ShellWorkspace'),
  git: () => import('../GitWorkspace'),
  http: () => import('../HttpWorkspace'),
  oauth: () => import('../OAuthWorkspace'),
  quiz: () => import('../SecurityQuizWorkspace'),
  ts: () => import('../TsWorkspace'),
  docker: () => import('../DockerWorkspace'),
  ci: () => import('../CiWorkspace'),
  aws: () => import('../AwsWorkspace'),
  terraform: () => import('../TerraformWorkspace'),
  kubernetes: () => import('../KubernetesWorkspace'),
  ai: () => import('../AiWorkspace'),
  writing: () => import('../WritingWorkspace'),
  roleplay: () => import('../RoleplayWorkspace'),
  observability: () => import('../ObservabilityWorkspace'),
  realworld: () => import('../RealWorldWorkspace'),
} satisfies Record<string, Load>;

export type WorkspaceKind = keyof typeof LOADERS;

const COMPONENTS = Object.fromEntries(Object.entries(LOADERS).map(([kind, load]) => [kind, lazy(load as Load)])) as unknown as Record<WorkspaceKind, ComponentType<WorkspaceProps>>;

/** Which tool a level uses. */
export function workspaceKind({ environment, type, module }: Pick<LevelMeta, 'environment' | 'type' | 'module'>): WorkspaceKind | null {
  if (environment === 'http') return module === 'oauth-oidc' || module === 'jwt-rbac' ? 'oauth' : 'http';
  if (environment === 'js') return 'ts';
  if (environment in LOADERS) return environment as WorkspaceKind;
  if (type === 'decomposition') return 'writing';
  return type in LOADERS ? type as WorkspaceKind : null;
}

/** Fetch a level's tool ahead of time. */
export function preloadWorkspace(level: LevelMeta): void {
  const kind = workspaceKind(level);
  if (kind) LOADERS[kind]().catch(() => undefined);
}

export default function LevelWorkspace(props: WorkspaceProps) {
  const kind = workspaceKind(props.level);
  if (!kind) return <p style={{ padding: 24 }}>This level has no workspace yet.</p>;
  const Workspace = COMPONENTS[kind];
  return <Suspense fallback={<p role="status" style={{ padding: 24 }}>Opening the workspace…</p>}><Workspace {...props} /></Suspense>;
}
