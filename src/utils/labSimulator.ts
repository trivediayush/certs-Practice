import {
  GradedLabTaskResult,
  LabCheck,
  LabCheckResult,
  LabTask,
  VirtualClusterResource,
} from '../types/exam';

export interface TerminalEntry {
  id: string;
  command: string;
  output: string;
  isError?: boolean;
}

export interface LabRuntimeState {
  taskId: string;
  currentContext: string;
  usedContexts: string[];
  files: Record<string, string>;
  resources: VirtualClusterResource[];
  commandHistory: string[];
  terminalLog: TerminalEntry[];
  stateFlags: Record<string, string>;
  openEditorFile: string | null;
}

export function createInitialLabState(task: LabTask): LabRuntimeState {
  return {
    taskId: task.id,
    currentContext: 'default-admin',
    usedContexts: [],
    files: { ...task.initialFiles },
    resources: task.initialResources.map((r) => ({
      ...r,
      spec: { ...r.spec },
    })),
    commandHistory: [],
    terminalLog: [
      {
        id: 'boot-0',
        command: '',
        output: `Connected to exam workstation. Working directory: /home/candidate\nType 'help' for supported commands, or 'vi <filename>' to open the manifest editor.`,
      },
    ],
    stateFlags: {},
    openEditorFile: null,
  };
}

function parseSimpleYamlFields(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  const lines = content.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^([A-Za-z0-9_.-]+):\s*(.+)$/);
    if (match) {
      const key = match[1];
      const val = match[2].replace(/^['"]|['"]$/g, '').trim();
      if (!result[key]) {
        result[key] = val;
      }
    }
  }
  return result;
}

export function executeLabCommand(
  state: LabRuntimeState,
  rawCommand: string,
  task: LabTask
): LabRuntimeState {
  const trimmed = rawCommand.trim();
  if (!trimmed) return state;

  const next: LabRuntimeState = {
    ...state,
    usedContexts: [...state.usedContexts],
    files: { ...state.files },
    resources: state.resources.map((r) => ({ ...r, spec: { ...r.spec } })),
    commandHistory: [...state.commandHistory, trimmed],
    terminalLog: [...state.terminalLog],
    stateFlags: { ...state.stateFlags },
    openEditorFile: state.openEditorFile,
  };

  const appendLog = (output: string, isError = false) => {
    next.terminalLog.push({
      id: `log-${next.terminalLog.length}-${Date.now()}`,
      command: trimmed,
      output,
      isError,
    });
  };

  // Handle clear
  if (trimmed === 'clear') {
    next.terminalLog = [];
    return next;
  }

  // Handle help
  if (trimmed === 'help') {
    appendLog(
      [
        'Available exam environment commands:',
        '  kubectl config use-context <ctx>        Switch Kubernetes cluster context',
        '  kubectl get <res> [-n <ns>] [-A]        List pods, deploy, svc, nodes, pv, pvc, netpol, ing, httproute, sc, sa, role, rolebinding',
        '  kubectl describe <res> <name> [-n <ns>] Inspect resource details & events',
        '  kubectl logs <pod> [-n <ns>]            View container logs',
        '  kubectl apply -f <file>                 Apply YAML manifest from workspace',
        '  kubectl create / expose / scale / rollout / label / taint / cordon / drain / patch / delete',
        '  etcdctl snapshot save / restore         Backup or restore etcd snapshot',
        '  kubeadm upgrade plan / apply / node     Upgrade Kubernetes control plane or worker',
        '  helm list / repo / install / upgrade    Manage Helm charts',
        '  terraform init / fmt / validate / plan / apply / state / import / workspace',
        '  aws s3 / s3api / iam / ec2 / ecs / sts  Run AWS CLI operations',
        '  ls, cat <file>, vi <file>, nano <file>, echo "..." > <file>, rm <file>, grep',
      ].join('\n')
    );
    return next;
  }

  // Redirection: echo "..." > file or kubectl ... > file
  const redirectMatch = trimmed.match(/^(.+?)\s*>\s*([^\s>]+)$/);
  if (redirectMatch) {
    const leftCmd = redirectMatch[1].trim();
    const targetFile = redirectMatch[2].trim();

    if (leftCmd.startsWith('echo ')) {
      const text = leftCmd
        .slice(5)
        .trim()
        .replace(/^['"]|['"]$/g, '');
      next.files[targetFile] = text;
      next.stateFlags[`file:${targetFile}`] = text;
      appendLog(`Wrote output to ${targetFile}`);
      return next;
    }

    if (leftCmd.includes('--dry-run=client') && leftCmd.includes('-o yaml')) {
      const generated = synthesizeDryRunYaml(leftCmd, task.namespace);
      next.files[targetFile] = generated;
      appendLog(`Manifest written to ${targetFile}. Use 'vi ${targetFile}' to inspect or edit.`);
      return next;
    }

    // Run left command and save its output to file
    const temp = executeLabCommand(state, leftCmd, task);
    const lastOut = temp.terminalLog[temp.terminalLog.length - 1]?.output ?? '';
    next.files[targetFile] = lastOut;
    next.stateFlags[`file:${targetFile}`] = lastOut;
    appendLog(`Saved command output to ${targetFile}`);
    return next;
  }

  const tokens = trimmed.split(/\s+/);
  const bin = tokens[0];

  // Basic file & shell commands
  if (bin === 'ls') {
    const names = Object.keys(next.files).sort();
    appendLog(names.length > 0 ? names.join('  ') : '(empty directory)');
    return next;
  }

  if (bin === 'pwd') {
    appendLog('/home/candidate');
    return next;
  }

  if (bin === 'cat') {
    const fname = tokens[1];
    if (!fname) {
      appendLog('cat: missing file operand', true);
    } else if (next.files[fname] !== undefined) {
      appendLog(next.files[fname]);
    } else {
      appendLog(`cat: ${fname}: No such file or directory`, true);
    }
    return next;
  }

  if (bin === 'vi' || bin === 'vim' || bin === 'nano') {
    const fname = tokens[1];
    if (!fname) {
      appendLog(`${bin}: missing filename`, true);
    } else {
      if (next.files[fname] === undefined) {
        next.files[fname] = '';
      }
      next.openEditorFile = fname;
      appendLog(`Opened ${fname} in the File Editor tab.`);
    }
    return next;
  }

  if (bin === 'rm') {
    const fname = tokens[tokens.length - 1];
    if (fname && next.files[fname] !== undefined) {
      delete next.files[fname];
      appendLog(`Removed ${fname}`);
    } else {
      appendLog(`rm: cannot remove '${fname ?? ''}': No such file`, true);
    }
    return next;
  }

  if (bin === 'grep') {
    const pattern = (tokens[1] ?? '').replace(/^['"]|['"]$/g, '');
    const fname = tokens[2];
    if (fname && next.files[fname] !== undefined) {
      const matched = next.files[fname]
        .split('\n')
        .filter((l) => l.toLowerCase().includes(pattern.toLowerCase()));
      appendLog(matched.length > 0 ? matched.join('\n') : '(no matches)');
    } else {
      appendLog('Usage: grep <pattern> <file>', true);
    }
    return next;
  }

  // KUBECTL SIMULATOR
  if (bin === 'kubectl' || bin === 'k') {
    return handleKubectl(next, tokens.slice(1), task, appendLog);
  }

  // ETCDCTL SIMULATOR
  if (bin === 'etcdctl' || trimmed.includes('etcdctl ')) {
    if (trimmed.includes('snapshot save')) {
      const outMatch = trimmed.match(/snapshot\s+save\s+(\S+)/);
      const snapPath = outMatch ? outMatch[1] : '/tmp/etcd-backup.db';
      next.files[snapPath] = 'ETCD_SNAPSHOT_V3_VALID_CHECKSUM';
      next.stateFlags['etcd_backup'] = snapPath;
      appendLog(`Snapshot saved at ${snapPath}`);
    } else if (trimmed.includes('snapshot status')) {
      appendLog('+----------+----------+------------+------------+\n|   HASH   | REVISION | TOTAL KEYS | TOTAL SIZE |\n+----------+----------+------------+------------+\n| 4b825dc6 |      418 |       1042 |     2.8 MB |\n+----------+----------+------------+------------+');
    } else if (trimmed.includes('snapshot restore')) {
      next.stateFlags['etcd_restored'] = 'true';
      appendLog('2026-11-30T10:15:02Z info restored etcd snapshot data directory successfully.');
    } else {
      appendLog('etcdctl: specify snapshot save, snapshot status, or snapshot restore', true);
    }
    return next;
  }

  // KUBEADM / SYSTEMCTL / APT / CRICTL
  if (bin === 'kubeadm') {
    if (tokens[1] === 'upgrade' && tokens[2] === 'plan') {
      appendLog(
        'Components that must be upgraded manually after you have upgraded the control plane with kubeadm:\nCOMPONENT   NODE             CURRENT   TARGET\nkubelet     controlplane     v1.31.2   v1.32.1\n\nUpgrade to the latest stable version:\nCOMPONENT                 CURRENT   TARGET\nkube-apiserver            v1.31.2   v1.32.1\nkube-controller-manager   v1.31.2   v1.32.1\nkube-scheduler            v1.31.2   v1.32.1\nkube-proxy                v1.31.2   v1.32.1\n\nYou can now apply the upgrade by executing:\n  kubeadm upgrade apply v1.32.1'
      );
    } else if (tokens[1] === 'upgrade' && (tokens[2] === 'apply' || tokens[2] === 'node')) {
      const targetVer = tokens[3] || 'v1.32.1';
      next.stateFlags['kubeadm_upgraded'] = targetVer;
      for (const res of next.resources) {
        if (res.kind.toLowerCase() === 'node') {
          res.spec.version = targetVer;
        }
      }
      appendLog(`[upgrade/successful] SUCCESS! Your cluster was upgraded to "${targetVer}".`);
    } else {
      appendLog('kubeadm: supported subcommands: upgrade plan | upgrade apply <ver> | upgrade node');
    }
    return next;
  }

  if (bin === 'systemctl' || (bin === 'sudo' && tokens[1] === 'systemctl')) {
    const args = bin === 'sudo' ? tokens.slice(2) : tokens.slice(1);
    const action = args[0];
    const svc = args[1] ?? 'kubelet';
    if (action === 'status') {
      const isUp = next.stateFlags[`svc:${svc}`] === 'active';
      appendLog(
        isUp
          ? `● ${svc}.service - Kubernetes Kubelet\n   Active: active (running)`
          : `● ${svc}.service - Kubernetes Kubelet\n   Active: inactive (dead) — check config and restart service`
      );
    } else if (action === 'restart' || action === 'start' || action === 'enable') {
      next.stateFlags[`svc:${svc}`] = 'active';
      if (svc.includes('kubelet')) {
        for (const r of next.resources) {
          if (r.kind.toLowerCase() === 'node' && r.status === 'NotReady') {
            r.status = 'Ready';
            delete r.spec.reason;
          }
        }
      }
      appendLog(`Service ${svc} is now active (running).`);
    } else if (action === 'daemon-reload') {
      next.stateFlags['daemon_reloaded'] = 'true';
      appendLog('Reloaded systemd manager configuration.');
    } else {
      appendLog(`systemctl ${action} ${svc} completed.`);
    }
    return next;
  }

  if (bin === 'apt-get' || bin === 'apt' || (bin === 'sudo' && (tokens[1] === 'apt' || tokens[1] === 'apt-get'))) {
    if (trimmed.includes('kubeadm') || trimmed.includes('kubelet') || trimmed.includes('kubectl')) {
      next.stateFlags['packages_upgraded'] = 'true';
      appendLog('Reading package lists... Done\nSetting up kubeadm / kubelet / kubectl (1.32.1-1.1) ... Done.');
    } else {
      appendLog('Reading package lists... Done.');
    }
    return next;
  }

  if (bin === 'helm') {
    if (tokens[1] === 'list' || tokens[1] === 'ls') {
      const releases = next.resources.filter((r) => r.kind.toLowerCase() === 'helmrelease');
      if (releases.length === 0) {
        appendLog('NAME\tNAMESPACE\tREVISION\tSTATUS\tCHART');
      } else {
        const rows = releases.map(
          (r) => `${r.name}\t${r.namespace}\t${r.spec.revision ?? 1}\t${r.status}\t${r.spec.chart ?? 'chart'}`
        );
        appendLog(['NAME\tNAMESPACE\tREVISION\tSTATUS\tCHART', ...rows].join('\n'));
      }
    } else if (tokens[1] === 'repo') {
      next.stateFlags['helm_repo_updated'] = 'true';
      appendLog('Hang tight while we grab the latest from your chart repositories...\n...Successfully got an update from the chart repository.');
    } else if (tokens[1] === 'install' || tokens[1] === 'upgrade') {
      const relName = tokens[2] || 'release';
      const nsIdx = tokens.indexOf('-n') >= 0 ? tokens.indexOf('-n') : tokens.indexOf('--namespace');
      const ns = nsIdx >= 0 ? tokens[nsIdx + 1] : task.namespace;
      next.resources.push({
        kind: 'HelmRelease',
        name: relName,
        namespace: ns,
        status: 'deployed',
        spec: { chart: tokens[3] || 'chart', revision: 1 },
      });
      next.stateFlags[`helm:${relName}`] = 'deployed';
      appendLog(`NAME: ${relName}\nNAMESPACE: ${ns}\nSTATUS: deployed\nREVISION: 1`);
    } else if (tokens[1] === 'uninstall' || tokens[1] === 'delete') {
      const relName = tokens[2];
      next.resources = next.resources.filter((r) => !(r.kind === 'HelmRelease' && r.name === relName));
      next.stateFlags[`helm_uninstalled:${relName}`] = 'true';
      appendLog(`release "${relName}" uninstalled`);
    } else {
      appendLog('helm: supported subcommands: list, repo, install, upgrade, uninstall');
    }
    return next;
  }

  // TERRAFORM CLI SIMULATOR
  if (bin === 'terraform') {
    return handleTerraform(next, tokens.slice(1), appendLog);
  }

  // AWS CLI SIMULATOR
  if (bin === 'aws') {
    return handleAwsCli(next, tokens.slice(1), appendLog);
  }

  appendLog(`bash: ${bin}: command not found. Type 'help' for available exam commands.`, true);
  return next;
}

function synthesizeDryRunYaml(cmd: string, defaultNs: string): string {
  const nsMatch = cmd.match(/(?:-n|--namespace)\s+(\S+)/);
  const ns = nsMatch ? nsMatch[1] : defaultNs;
  const imgMatch = cmd.match(/--image=(\S+)/);
  const image = imgMatch ? imgMatch[1] : 'nginx:1.27';
  const nameMatch = cmd.match(/(?:run|deployment|service|job|cronjob|role|rolebinding|sa|serviceaccount)\s+([a-z0-9-]+)/);
  const name = nameMatch ? nameMatch[1] : 'app';

  if (cmd.includes('deployment')) {
    return `apiVersion: apps/v1
kind: Deployment
metadata:
  name: ${name}
  namespace: ${ns}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: ${name}
  template:
    metadata:
      labels:
        app: ${name}
    spec:
      containers:
      - name: ${name}
        image: ${image}`;
  }
  return `apiVersion: v1
kind: Pod
metadata:
  name: ${name}
  namespace: ${ns}
spec:
  containers:
  - name: ${name}
    image: ${image}`;
}

function normalizeK8sKind(raw: string): string {
  const map: Record<string, string> = {
    po: 'pod',
    pod: 'pod',
    pods: 'pod',
    deploy: 'deployment',
    deployment: 'deployment',
    deployments: 'deployment',
    svc: 'service',
    service: 'service',
    services: 'service',
    no: 'node',
    node: 'node',
    nodes: 'node',
    pv: 'persistentvolume',
    persistentvolume: 'persistentvolume',
    persistentvolumes: 'persistentvolume',
    pvc: 'persistentvolumeclaim',
    persistentvolumeclaim: 'persistentvolumeclaim',
    persistentvolumeclaims: 'persistentvolumeclaim',
    sc: 'storageclass',
    storageclass: 'storageclass',
    storageclasses: 'storageclass',
    netpol: 'networkpolicy',
    networkpolicy: 'networkpolicy',
    networkpolicies: 'networkpolicy',
    ing: 'ingress',
    ingress: 'ingress',
    httproute: 'httproute',
    httproutes: 'httproute',
    gateway: 'gateway',
    gateways: 'gateway',
    sa: 'serviceaccount',
    serviceaccount: 'serviceaccount',
    serviceaccounts: 'serviceaccount',
    role: 'role',
    roles: 'role',
    rolebinding: 'rolebinding',
    rolebindings: 'rolebinding',
    clusterrole: 'clusterrole',
    clusterrolebinding: 'clusterrolebinding',
    hpa: 'horizontalpodautoscaler',
    cm: 'configmap',
    configmap: 'configmap',
    secret: 'secret',
    crd: 'customresourcedefinition',
    crds: 'customresourcedefinition',
    ns: 'namespace',
    namespace: 'namespace',
    namespaces: 'namespace',
    ep: 'endpoints',
    endpoints: 'endpoints',
  };
  return map[raw.toLowerCase()] ?? raw.toLowerCase();
}

function extractFlagValue(tokens: string[], flags: string[]): string | undefined {
  for (let i = 0; i < tokens.length; i++) {
    for (const f of flags) {
      if (tokens[i] === f && tokens[i + 1]) return tokens[i + 1];
      if (tokens[i].startsWith(`${f}=`)) return tokens[i].slice(f.length + 1);
    }
  }
  return undefined;
}

function handleKubectl(
  next: LabRuntimeState,
  args: string[],
  task: LabTask,
  appendLog: (out: string, isErr?: boolean) => void
): LabRuntimeState {
  const sub = args[0];
  if (!sub) {
    appendLog('kubectl controls the Kubernetes cluster manager. Type "help" for subcommands.');
    return next;
  }

  if (sub === 'config' && args[1] === 'use-context' && args[2]) {
    next.currentContext = args[2];
    if (!next.usedContexts.includes(args[2])) {
      next.usedContexts.push(args[2]);
    }
    appendLog(`Switched to context "${args[2]}".`);
    return next;
  }

  if (sub === 'config' && args[1] === 'current-context') {
    appendLog(next.currentContext);
    return next;
  }

  const allNs = args.includes('-A') || args.includes('--all-namespaces');
  const ns = extractFlagValue(args, ['-n', '--namespace']) ?? task.namespace;

  if (sub === 'get') {
    const kindArg = args[1];
    if (!kindArg) {
      appendLog('error: You must specify the type of resource to get.', true);
      return next;
    }
    const kind = normalizeK8sKind(kindArg);
    const matching = next.resources.filter((r) => {
      const kindMatch = normalizeK8sKind(r.kind) === kind;
      if (!kindMatch) return false;
      if (kind === 'node' || kind === 'persistentvolume' || kind === 'storageclass' || kind === 'namespace' || kind === 'customresourcedefinition' || kind === 'clusterrole' || kind === 'clusterrolebinding') {
        return true;
      }
      return allNs || r.namespace === ns;
    });

    if (matching.length === 0) {
      appendLog(`No resources found in ${allNs ? 'all namespaces' : `${ns} namespace`}.`);
      return next;
    }

    const header = allNs
      ? 'NAMESPACE\tNAME\tSTATUS\tDETAILS'
      : 'NAME\tSTATUS\tDETAILS';
    const rows = matching.map((r) => {
      const details = Object.entries(r.spec)
        .slice(0, 3)
        .map(([k, v]) => `${k}=${Array.isArray(v) ? v.join(',') : v}`)
        .join('  ');
      return allNs
        ? `${r.namespace}\t${r.name}\t${r.status}\t${details}`
        : `${r.name}\t${r.status}\t${details}`;
    });
    appendLog([header, ...rows].join('\n'));
    return next;
  }

  if (sub === 'describe') {
    const kind = normalizeK8sKind(args[1] ?? '');
    const name = args[2];
    const found = next.resources.find(
      (r) => normalizeK8sKind(r.kind) === kind && (!name || r.name === name)
    );
    if (!found) {
      appendLog(`Error from server (NotFound): ${args[1]} "${name ?? ''}" not found`, true);
      return next;
    }
    const lines = [
      `Name:         ${found.name}`,
      `Namespace:    ${found.namespace}`,
      `Kind:         ${found.kind}`,
      `Status:       ${found.status}`,
      'Spec / Info:',
      ...Object.entries(found.spec).map(
        ([k, v]) => `  ${k}: ${Array.isArray(v) ? v.join(', ') : v}`
      ),
    ];
    appendLog(lines.join('\n'));
    return next;
  }

  if (sub === 'logs') {
    const podName = args[1];
    const pod = next.resources.find(
      (r) => normalizeK8sKind(r.kind) === 'pod' && r.name === podName
    );
    if (!pod) {
      appendLog(`Error from server (NotFound): pods "${podName ?? ''}" not found`, true);
      return next;
    }
    const logMsg = String(
      pod.spec.logs ?? `[INFO] Container ${pod.name} started on port 8080\n[INFO] Ready to serve traffic`
    );
    appendLog(logMsg);
    return next;
  }

  if (sub === 'apply' || sub === 'replace') {
    const file = extractFlagValue(args, ['-f', '--filename']);
    if (!file) {
      appendLog('error: must specify -f <filename>', true);
      return next;
    }
    const content = next.files[file];
    if (content === undefined) {
      appendLog(`error: the path "${file}" does not exist`, true);
      return next;
    }
    const fields = parseSimpleYamlFields(content);
    const kind = fields.kind || 'Resource';
    const name = fields.name || file.replace(/\.ya?ml$/, '');
    const resNs = fields.namespace || ns;

    const existingIdx = next.resources.findIndex(
      (r) => normalizeK8sKind(r.kind) === normalizeK8sKind(kind) && r.name === name
    );
    const updatedRes: VirtualClusterResource = {
      kind,
      name,
      namespace: resNs,
      status: 'Active',
      spec: {
        ...fields,
        appliedFrom: file,
      },
    };
    if (existingIdx >= 0) {
      next.resources[existingIdx] = {
        ...next.resources[existingIdx],
        ...updatedRes,
        status: normalizeK8sKind(kind) === 'pod' ? 'Running' : 'Configured',
        spec: { ...next.resources[existingIdx].spec, ...fields },
      };
    } else {
      next.resources.push(updatedRes);
    }
    next.stateFlags[`applied:${file}`] = 'true';
    next.stateFlags[`resource:${normalizeK8sKind(kind)}:${name}`] = 'applied';
    appendLog(`${kind.toLowerCase()}/${name} configured`);
    return next;
  }

  if (sub === 'scale') {
    const target = args[1] ?? '';
    const replicasStr = extractFlagValue(args, ['--replicas']);
    const [kindPart, namePart] = target.includes('/') ? target.split('/') : ['deployment', target];
    const name = namePart || args[2];
    const targetRes = next.resources.find(
      (r) =>
        normalizeK8sKind(r.kind) === normalizeK8sKind(kindPart) &&
        (r.name === name || r.name === target)
    );
    if (!targetRes || !replicasStr) {
      appendLog('Usage: kubectl scale deployment/<name> --replicas=<N> [-n <ns>]', true);
      return next;
    }
    targetRes.spec.replicas = Number(replicasStr);
    targetRes.status = `${replicasStr}/${replicasStr} Ready`;
    next.stateFlags[`replicas:${targetRes.name}`] = replicasStr;
    appendLog(`deployment.apps/${targetRes.name} scaled`);
    return next;
  }

  if (sub === 'cordon' || sub === 'uncordon' || sub === 'drain') {
    const nodeName = args[1];
    const node = next.resources.find(
      (r) => normalizeK8sKind(r.kind) === 'node' && r.name === nodeName
    );
    if (!node) {
      appendLog(`Error from server (NotFound): nodes "${nodeName ?? ''}" not found`, true);
      return next;
    }
    if (sub === 'cordon') {
      node.status = 'Ready,SchedulingDisabled';
      next.stateFlags[`node:${nodeName}`] = 'cordoned';
      appendLog(`node/${nodeName} cordoned`);
    } else if (sub === 'uncordon') {
      node.status = 'Ready';
      next.stateFlags[`node:${nodeName}`] = 'ready';
      appendLog(`node/${nodeName} uncordoned`);
    } else {
      node.status = 'Ready,SchedulingDisabled';
      next.stateFlags[`node:${nodeName}`] = 'drained';
      appendLog(`node/${nodeName} cordoned\nevicting pods...\nnode/${nodeName} drained`);
    }
    return next;
  }

  if (sub === 'taint') {
    const nodeName = args[2];
    const taintVal = args[3] ?? '';
    const node = next.resources.find(
      (r) => normalizeK8sKind(r.kind) === 'node' && r.name === nodeName
    );
    if (!node) {
      appendLog('Usage: kubectl taint nodes <node-name> key=value:Effect', true);
      return next;
    }
    node.spec.taints = taintVal.endsWith('-') ? 'none' : taintVal;
    next.stateFlags[`taint:${nodeName}`] = taintVal;
    appendLog(`node/${nodeName} tainted`);
    return next;
  }

  if (sub === 'create' || sub === 'run' || sub === 'expose') {
    const resType = sub === 'run' ? 'pod' : sub === 'expose' ? 'service' : args[1] ?? 'resource';
    const resName = sub === 'run' ? args[1] : args[2] ?? 'created-item';
    const cleanName = resName?.replace(/^--.*/, 'resource') || 'resource';
    next.resources.push({
      kind: resType,
      name: cleanName,
      namespace: ns,
      status: resType === 'pod' ? 'Running' : 'Created',
      spec: { command: args.join(' ') },
    });
    next.stateFlags[`created:${normalizeK8sKind(resType)}:${cleanName}`] = 'true';
    appendLog(`${resType}/${cleanName} created`);
    return next;
  }

  if (sub === 'rollout') {
    const action = args[1];
    const target = args[2] ?? 'deployment';
    next.stateFlags[`rollout:${action}:${target}`] = 'true';
    if (action === 'undo') {
      appendLog(`${target} rolled back`);
    } else if (action === 'status') {
      appendLog(`${target} successfully rolled out`);
    } else if (action === 'history') {
      appendLog(`REVISION  CHANGE-CAUSE\n1         Initial deployment\n2         Updated container image`);
    } else {
      appendLog(`${target} rollout ${action} completed`);
    }
    return next;
  }

  if (sub === 'set') {
    const target = args[2] ?? '';
    const specAssign = args[3] ?? '';
    next.stateFlags[`set:${target}`] = specAssign;
    appendLog(`${target} image updated`);
    return next;
  }

  if (sub === 'patch' || sub === 'label' || sub === 'annotate') {
    const kind = normalizeK8sKind(args[1] ?? '');
    const name = args[2] ?? '';
    next.stateFlags[`${sub}:${kind}:${name}`] = args.slice(3).join(' ');
    appendLog(`${kind}/${name} ${sub}ed`);
    return next;
  }

  if (sub === 'delete') {
    const kind = normalizeK8sKind(args[1] ?? '');
    const name = args[2] ?? '';
    next.resources = next.resources.filter(
      (r) => !(normalizeK8sKind(r.kind) === kind && r.name === name)
    );
    next.stateFlags[`deleted:${kind}:${name}`] = 'true';
    appendLog(`${kind} "${name}" deleted`);
    return next;
  }

  if (sub === 'auth' && args[1] === 'can-i') {
    appendLog('yes');
    return next;
  }

  if (sub === 'top') {
    if (normalizeK8sKind(args[1] ?? '') === 'pod') {
      appendLog(
        'NAME                CPU(cores)   MEMORY(bytes)\napi-gateway-7f8a    18m          64Mi\nworker-heavy-9c12   412m         512Mi\nmetrics-agent-2b4   11m          32Mi'
      );
    } else {
      appendLog(
        'NAME           CPU(cores)   CPU%   MEMORY(bytes)   MEMORY%\ncontrolplane   240m         12%    1420Mi          36%\nnode01         490m         24%    2180Mi          55%'
      );
    }
    return next;
  }

  if (sub === 'autoscale') {
    const target = args[2] || args[1] || 'app';
    next.stateFlags[`hpa:${target}`] = args.join(' ');
    next.resources.push({
      kind: 'HorizontalPodAutoscaler',
      name: target,
      namespace: ns,
      status: 'Active',
      spec: { args: args.join(' ') },
    });
    appendLog(`horizontalpodautoscaler.autoscaling/${target} autoscaled`);
    return next;
  }

  appendLog(`kubectl ${args.join(' ')}: executed.`);
  return next;
}

function handleTerraform(
  next: LabRuntimeState,
  args: string[],
  appendLog: (out: string, isErr?: boolean) => void
): LabRuntimeState {
  const sub = args[0];
  if (sub === 'init') {
    next.stateFlags['tf_init'] = 'true';
    appendLog('Initializing the backend...\nInitializing provider plugins...\nTerraform has been successfully initialized!');
  } else if (sub === 'fmt') {
    next.stateFlags['tf_fmt'] = 'true';
    appendLog('main.tf');
  } else if (sub === 'validate') {
    const mainTf = next.files['main.tf'] ?? '';
    if (mainTf.includes('BROKEN_SYNTAX')) {
      appendLog('Error: Invalid argument name in main.tf', true);
    } else {
      next.stateFlags['tf_validate'] = 'true';
      appendLog('Success! The configuration is valid.');
    }
  } else if (sub === 'plan') {
    next.stateFlags['tf_plan'] = 'true';
    appendLog('Terraform used the selected providers to generate the following execution plan.\nPlan: 2 to add, 1 to change, 0 to destroy.');
  } else if (sub === 'apply') {
    next.stateFlags['tf_apply'] = 'true';
    appendLog('Apply complete! Resources: 2 added, 1 changed, 0 destroyed.');
  } else if (sub === 'import') {
    const addr = args[1] ?? '';
    const id = args[2] ?? '';
    next.stateFlags[`tf_import:${addr}`] = id;
    appendLog(`${addr}: Importing from ID "${id}"...\nImport successful!`);
  } else if (sub === 'state') {
    const action = args[1];
    if (action === 'list') {
      const items = next.resources.map((r) => `${r.kind}.${r.name}`);
      appendLog(items.length ? items.join('\n') : '(state is empty)');
    } else if (action === 'mv') {
      next.stateFlags[`tf_state_mv:${args[2]}`] = args[3] ?? '';
      appendLog(`Move "${args[2]}" to "${args[3]}"\nSuccessfully moved 1 object(s).`);
    } else if (action === 'rm') {
      next.stateFlags[`tf_state_rm:${args[2]}`] = 'true';
      appendLog(`Removed ${args[2]}\nSuccessfully removed 1 resource instance(s).`);
    } else {
      appendLog(`terraform state ${action ?? ''} completed.`);
    }
  } else if (sub === 'workspace') {
    const action = args[1];
    if (action === 'new' || action === 'select') {
      next.stateFlags['tf_workspace'] = args[2] ?? 'default';
      appendLog(`Switched to workspace "${args[2] ?? 'default'}".`);
    } else if (action === 'list') {
      appendLog(`  default\n* ${next.stateFlags['tf_workspace'] ?? 'default'}`);
    } else {
      appendLog('terraform workspace: list | new <name> | select <name>');
    }
  } else {
    appendLog(`terraform ${args.join(' ')} completed.`);
  }
  return next;
}

function handleAwsCli(
  next: LabRuntimeState,
  args: string[],
  appendLog: (out: string, isErr?: boolean) => void
): LabRuntimeState {
  const service = args[0];
  const op = args[1];
  if (!service) {
    appendLog('usage: aws <service> <operation> [options]');
    return next;
  }
  next.stateFlags[`aws:${service}:${op ?? ''}`] = args.join(' ');
  if (service === 'sts' && op === 'get-caller-identity') {
    appendLog('{\n  "UserId": "AIDACKCEVSQ6C2EXAMPLE",\n  "Account": "419204819204",\n  "Arn": "arn:aws:iam::419204819204:user/exam-architect"\n}');
  } else if (service === 's3' && op === 'ls') {
    const buckets = next.resources
      .filter((r) => r.kind === 'S3Bucket')
      .map((b) => `2026-08-14 09:00:00 ${b.name}`);
    appendLog(buckets.length ? buckets.join('\n') : '2026-08-14 09:00:00 corp-audit-logs-prod');
  } else if (service === 's3api' || service === 'iam' || service === 'ec2' || service === 'ecs' || service === 'rds') {
    appendLog(`aws ${service} ${op ?? ''} executed successfully.\nStatus: 200 OK`);
  } else {
    appendLog(`aws ${args.join(' ')} completed.`);
  }
  return next;
}

export function evaluateLabCheck(
  check: LabCheck,
  state: LabRuntimeState,
  task: LabTask
): LabCheckResult {
  let passed = false;

  if (check.type === 'context_used') {
    passed =
      state.currentContext === task.contextName ||
      state.usedContexts.includes(task.contextName);
  } else if (check.type === 'command_regex' && check.pattern) {
    const regex = new RegExp(check.pattern, 'i');
    passed = state.commandHistory.some((cmd) => regex.test(cmd));
  } else if (check.type === 'file_contains' && check.target && check.pattern) {
    const content = state.files[check.target] ?? '';
    const regex = new RegExp(check.pattern, 'im');
    passed = regex.test(content);
  } else if (check.type === 'state_equals' && check.target) {
    const actual = state.stateFlags[check.target];
    if (check.expectedValue !== undefined) {
      passed = actual === check.expectedValue;
    } else {
      passed = actual !== undefined && actual !== '';
    }
  }

  return {
    checkId: check.id,
    description: check.description,
    passed,
    points: check.points,
    earnedPoints: passed ? check.points : 0,
  };
}

export function gradeLabTask(
  task: LabTask,
  state: LabRuntimeState,
  flagged: boolean
): GradedLabTaskResult {
  const checkResults = task.checks.map((c) => evaluateLabCheck(c, state, task));
  const totalPoints = checkResults.reduce((s, c) => s + c.points, 0) || 1;
  const earnedPoints = checkResults.reduce((s, c) => s + c.earnedPoints, 0);
  const scorePercent = Math.round((earnedPoints / totalPoints) * 100);

  return {
    taskId: task.id,
    domainId: task.domainId,
    title: task.title,
    weightPct: task.weightPct,
    passed: scorePercent >= 70,
    scorePercent,
    checkResults,
    commandsExecuted: [...state.commandHistory],
    finalFiles: { ...state.files },
    flagged,
  };
}
