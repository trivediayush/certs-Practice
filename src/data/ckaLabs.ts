import { LabTask } from '../types/exam';

export const CKA_EXAM_TASKS: LabTask[] = [
  // Domain 1: Troubleshooting (30% total weight across 5 tasks: 7+7+6+5+5 = 30%)
  {
    id: 'cka-01',
    certId: 'cka',
    domainId: 'cka-d1',
    title: 'Fix Worker Node in NotReady State (Stopped Kubelet)',
    weightPct: 7,
    durationMinutes: 8,
    difficulty: 'standard',
    contextName: 'k8s-prod-1',
    namespace: 'default',
    scenario: 'Worker node "node01" in cluster k8s-prod-1 is currently reporting Status: NotReady, preventing new pods from scheduling onto it.',
    requirements: [
      'Switch to context k8s-prod-1.',
      'Inspect node status using kubectl get nodes.',
      'Verify and start/restart the stopped kubelet service via systemctl.',
      'Confirm node01 transitions to Ready status.',
    ],
    initialFiles: {
      '/var/log/kubelet.log': 'systemd: kubelet.service entered failed state (stopped manually during maintenance)',
    },
    initialResources: [
      { kind: 'Node', name: 'controlplane', namespace: '', status: 'Ready', spec: { version: 'v1.32.1', role: 'control-plane' } },
      { kind: 'Node', name: 'node01', namespace: '', status: 'NotReady', spec: { version: 'v1.32.1', role: 'worker', reason: 'KubeletStopped' } },
    ],
    docsHintTitle: 'Troubleshooting Worker Nodes',
    docsHintSnippet: 'kubectl get nodes\nsystemctl status kubelet\nsudo systemctl restart kubelet\nsudo systemctl enable kubelet',
    checks: [
      { id: 'c1', description: 'Switched to cluster context k8s-prod-1', type: 'context_used', points: 20 },
      { id: 'c2', description: 'Checked cluster nodes or kubelet service status', type: 'command_regex', pattern: 'kubectl\\s+get\\s+no|systemctl\\s+status\\s+kubelet', points: 25 },
      { id: 'c3', description: 'Started or restarted kubelet service to restore Ready state', type: 'state_equals', target: 'svc:kubelet', expectedValue: 'active', points: 55 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-1',
      'kubectl get nodes',
      'systemctl status kubelet',
      'sudo systemctl restart kubelet',
      'kubectl get nodes',
    ],
    explanation: 'When a worker node is NotReady, inspect the kubelet daemon on the affected node first (`systemctl status kubelet` and `journalctl -u kubelet`). Starting/restarting kubelet restores node heartbeats to kube-apiserver.',
    docReference: 'Kubernetes Docs — Troubleshooting Clusters / Worker Nodes',
  },
  {
    id: 'cka-02',
    certId: 'cka',
    domainId: 'cka-d1',
    title: 'Fix Broken Service Selector for Web Application',
    weightPct: 7,
    durationMinutes: 8,
    difficulty: 'standard',
    contextName: 'k8s-prod-1',
    namespace: 'web-prod',
    scenario: 'Service "frontend-svc" in namespace "web-prod" has no ready endpoints and returns connection refused. The pods have label app=frontend-web, while the Service manifest selects the wrong label.',
    requirements: [
      'Switch to context k8s-prod-1.',
      'Inspect the pods and service in namespace web-prod.',
      'Fix the selector in frontend-svc.yaml so it matches app: frontend-web.',
      'Apply the updated manifest with kubectl apply -f frontend-svc.yaml.',
    ],
    initialFiles: {
      'frontend-svc.yaml': `apiVersion: v1
kind: Service
metadata:
  name: frontend-svc
  namespace: web-prod
spec:
  type: ClusterIP
  selector:
    app: frontend-wrong
  ports:
  - port: 80
    targetPort: 8080`,
    },
    initialResources: [
      { kind: 'Pod', name: 'frontend-web-6b7c', namespace: 'web-prod', status: 'Running', spec: { labels: 'app=frontend-web', port: 8080 } },
      { kind: 'Service', name: 'frontend-svc', namespace: 'web-prod', status: 'NoEndpoints', spec: { selector: 'app=frontend-wrong', port: 80 } },
    ],
    docsHintTitle: 'Debugging Services & Endpoints',
    docsHintSnippet: 'kubectl get pods -n web-prod --show-labels\nkubectl describe svc frontend-svc -n web-prod\nvi frontend-svc.yaml\nkubectl apply -f frontend-svc.yaml',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-1', type: 'context_used', points: 20 },
      { id: 'c2', description: 'Updated selector in frontend-svc.yaml to app: frontend-web', type: 'file_contains', target: 'frontend-svc.yaml', pattern: 'app:\\s*frontend-web', points: 45 },
      { id: 'c3', description: 'Applied frontend-svc.yaml to cluster', type: 'state_equals', target: 'applied:frontend-svc.yaml', expectedValue: 'true', points: 35 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-1',
      'kubectl get pods -n web-prod',
      'vi frontend-svc.yaml # change app: frontend-wrong -> app: frontend-web',
      'kubectl apply -f frontend-svc.yaml',
    ],
    solutionManifest: {
      filename: 'frontend-svc.yaml',
      content: `apiVersion: v1
kind: Service
metadata:
  name: frontend-svc
  namespace: web-prod
spec:
  type: ClusterIP
  selector:
    app: frontend-web
  ports:
  - port: 80
    targetPort: 8080`,
    },
    explanation: 'A Kubernetes Service only populates Endpoints / EndpointSlices when spec.selector matches all key-value labels on target Pods. Fixing app: frontend-web restores routing immediately.',
    docReference: 'Kubernetes Docs — Debug Services',
  },
  {
    id: 'cka-03',
    certId: 'cka',
    domainId: 'cka-d1',
    title: 'Debug CrashLoopBackOff Container & Fix Image/Command',
    weightPct: 6,
    durationMinutes: 8,
    difficulty: 'standard',
    contextName: 'k8s-prod-2',
    namespace: 'payments',
    scenario: 'Pod "checkout-api" in namespace "payments" is in CrashLoopBackOff because its container image tag is misspelled (nginx:1.99-broken) in checkout-pod.yaml.',
    requirements: [
      'Switch to context k8s-prod-2.',
      'Inspect the failing pod in namespace payments.',
      'Edit checkout-pod.yaml to fix the image to nginx:1.27-alpine.',
      'Apply the fixed manifest.',
    ],
    initialFiles: {
      'checkout-pod.yaml': `apiVersion: v1
kind: Pod
metadata:
  name: checkout-api
  namespace: payments
spec:
  containers:
  - name: api
    image: nginx:1.99-broken
    ports:
    - containerPort: 80`,
    },
    initialResources: [
      { kind: 'Pod', name: 'checkout-api', namespace: 'payments', status: 'ImagePullBackOff', spec: { image: 'nginx:1.99-broken', logs: 'Failed to pull image "nginx:1.99-broken": manifest unknown' } },
    ],
    docsHintTitle: 'Debugging Pods',
    docsHintSnippet: 'kubectl describe pod checkout-api -n payments\nvi checkout-pod.yaml\nkubectl apply -f checkout-pod.yaml',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-2', type: 'context_used', points: 20 },
      { id: 'c2', description: 'Corrected container image to nginx:1.27-alpine in checkout-pod.yaml', type: 'file_contains', target: 'checkout-pod.yaml', pattern: 'image:\\s*nginx:1\\.27-alpine', points: 45 },
      { id: 'c3', description: 'Applied updated checkout-pod.yaml', type: 'state_equals', target: 'applied:checkout-pod.yaml', expectedValue: 'true', points: 35 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-2',
      'kubectl describe pod checkout-api -n payments',
      'vi checkout-pod.yaml',
      'kubectl apply -f checkout-pod.yaml',
    ],
    solutionManifest: {
      filename: 'checkout-pod.yaml',
      content: `apiVersion: v1
kind: Pod
metadata:
  name: checkout-api
  namespace: payments
spec:
  containers:
  - name: api
    image: nginx:1.27-alpine
    ports:
    - containerPort: 80`,
    },
    explanation: 'Always check kubectl describe pod Events and kubectl logs to distinguish ImagePullBackOff (bad tag/registry auth) from runtime crashes.',
    docReference: 'Kubernetes Docs — Debug Running Pods',
  },
  {
    id: 'cka-04',
    certId: 'cka',
    domainId: 'cka-d1',
    title: 'Identify Highest CPU Pod and Save Name to File',
    weightPct: 5,
    durationMinutes: 6,
    difficulty: 'standard',
    contextName: 'k8s-prod-2',
    namespace: 'monitoring',
    scenario: 'Find the pod consuming the highest CPU in namespace "monitoring" using metrics-server (kubectl top) and write ONLY the pod name to /tmp/high-cpu-pod.txt.',
    requirements: [
      'Switch to context k8s-prod-2.',
      'Run kubectl top pods -n monitoring to identify the highest CPU pod.',
      'Write the exact pod name (worker-heavy-9c12) into /tmp/high-cpu-pod.txt.',
    ],
    initialFiles: {},
    initialResources: [
      { kind: 'Pod', name: 'api-gateway-7f8a', namespace: 'monitoring', status: 'Running', spec: { cpu: '18m', memory: '64Mi' } },
      { kind: 'Pod', name: 'worker-heavy-9c12', namespace: 'monitoring', status: 'Running', spec: { cpu: '412m', memory: '512Mi' } },
      { kind: 'Pod', name: 'metrics-agent-2b4', namespace: 'monitoring', status: 'Running', spec: { cpu: '11m', memory: '32Mi' } },
    ],
    docsHintTitle: 'Resource Metrics Pipeline (kubectl top)',
    docsHintSnippet: 'kubectl top pods -n monitoring --sort-by=cpu\necho "worker-heavy-9c12" > /tmp/high-cpu-pod.txt',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-2', type: 'context_used', points: 20 },
      { id: 'c2', description: 'Queried pod CPU usage via kubectl top pod', type: 'command_regex', pattern: 'kubectl\\s+top\\s+po', points: 30 },
      { id: 'c3', description: 'Wrote worker-heavy-9c12 to /tmp/high-cpu-pod.txt', type: 'file_contains', target: '/tmp/high-cpu-pod.txt', pattern: 'worker-heavy-9c12', points: 50 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-2',
      'kubectl top pods -n monitoring --sort-by=cpu',
      'echo "worker-heavy-9c12" > /tmp/high-cpu-pod.txt',
    ],
    explanation: 'kubectl top pods --sort-by=cpu queries metrics-server and sorts descending so the highest-CPU pod appears first. Redirect the exact name cleanly into the requested output path.',
    docReference: 'Kubernetes Docs — Tools for Monitoring Resources',
  },
  {
    id: 'cka-05',
    certId: 'cka',
    domainId: 'cka-d1',
    title: 'Fix Static Pod kube-apiserver Manifest Misconfiguration',
    weightPct: 5,
    durationMinutes: 8,
    difficulty: 'hard',
    contextName: 'k8s-prod-1',
    namespace: 'kube-system',
    scenario: 'The control plane static pod manifest /etc/kubernetes/manifests/kube-apiserver.yaml has an incorrect etcd client port (--etcd-servers=https://127.0.0.1:2380 instead of 2379). Fix the manifest.',
    requirements: [
      'Switch to context k8s-prod-1.',
      'Inspect /etc/kubernetes/manifests/kube-apiserver.yaml.',
      'Update --etcd-servers port from 2380 to 2379 (etcd client port).',
      'Save the manifest and verify with cat or kubectl get pods -n kube-system.',
    ],
    initialFiles: {
      '/etc/kubernetes/manifests/kube-apiserver.yaml': `apiVersion: v1
kind: Pod
metadata:
  name: kube-apiserver
  namespace: kube-system
spec:
  containers:
  - name: kube-apiserver
    image: registry.k8s.io/kube-apiserver:v1.32.1
    command:
    - kube-apiserver
    - --etcd-servers=https://127.0.0.1:2380
    - --secure-port=6443`,
    },
    initialResources: [
      { kind: 'Pod', name: 'kube-apiserver-controlplane', namespace: 'kube-system', status: 'CrashLoopBackOff', spec: { logs: 'context deadline exceeded connecting to etcd 127.0.0.1:2380' } },
      { kind: 'Pod', name: 'etcd-controlplane', namespace: 'kube-system', status: 'Running', spec: { clientPort: 2379, peerPort: 2380 } },
    ],
    docsHintTitle: 'Static Pods & etcd Ports',
    docsHintSnippet: 'etcd client port is 2379; peer communication port is 2380.\nEdit /etc/kubernetes/manifests/kube-apiserver.yaml — kubelet automatically restarts static pods on save.',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-1', type: 'context_used', points: 20 },
      { id: 'c2', description: 'Updated --etcd-servers to port 2379 in kube-apiserver.yaml', type: 'file_contains', target: '/etc/kubernetes/manifests/kube-apiserver.yaml', pattern: '--etcd-servers=https://127\\.0\\.0\\.1:2379', points: 80 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-1',
      'vi /etc/kubernetes/manifests/kube-apiserver.yaml # change 2380 to 2379',
      'kubectl get pods -n kube-system',
    ],
    explanation: 'Port 2379 is etcd’s client API port; 2380 is only for etcd peer-to-peer cluster sync. Because kube-apiserver is a static pod watched by kubelet in /etc/kubernetes/manifests/, saving the file triggers automatic pod restart.',
    docReference: 'Kubernetes Docs — Static Pods & Control Plane Troubleshooting',
  },

  // Domain 2: Cluster Architecture, Installation & Configuration (25%: 7+7+6+5 = 25%)
  {
    id: 'cka-06',
    certId: 'cka',
    domainId: 'cka-d2',
    title: 'Backup etcd Cluster Snapshot Using etcdctl',
    weightPct: 7,
    durationMinutes: 8,
    difficulty: 'standard',
    contextName: 'k8s-prod-1',
    namespace: 'kube-system',
    scenario: 'Before performing cluster maintenance, create a verified etcd v3 snapshot saved to /opt/etcd-backup.db using the cluster TLS certificates.',
    requirements: [
      'Switch to context k8s-prod-1.',
      'Run etcdctl snapshot save /opt/etcd-backup.db with --endpoints, --cacert, --cert, and --key flags.',
      'Verify the snapshot integrity using etcdctl snapshot status /opt/etcd-backup.db.',
    ],
    initialFiles: {
      '/etc/kubernetes/manifests/etcd.yaml': `    - --listen-client-urls=https://127.0.0.1:2379
    - --trusted-ca-file=/etc/kubernetes/pki/etcd/ca.crt
    - --cert-file=/etc/kubernetes/pki/etcd/server.crt
    - --key-file=/etc/kubernetes/pki/etcd/server.key`,
    },
    initialResources: [
      { kind: 'Pod', name: 'etcd-controlplane', namespace: 'kube-system', status: 'Running', spec: { endpoint: 'https://127.0.0.1:2379' } },
    ],
    docsHintTitle: 'Backing Up an etcd Cluster',
    docsHintSnippet: 'ETCDCTL_API=3 etcdctl snapshot save /opt/etcd-backup.db \\\n  --endpoints=https://127.0.0.1:2379 \\\n  --cacert=/etc/kubernetes/pki/etcd/ca.crt \\\n  --cert=/etc/kubernetes/pki/etcd/server.crt \\\n  --key=/etc/kubernetes/pki/etcd/server.key',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-1', type: 'context_used', points: 20 },
      { id: 'c2', description: 'Saved etcd snapshot to /opt/etcd-backup.db with TLS certs', type: 'state_equals', target: 'etcd_backup', expectedValue: '/opt/etcd-backup.db', points: 55 },
      { id: 'c3', description: 'Verified snapshot status with etcdctl snapshot status', type: 'command_regex', pattern: 'etcdctl\\s+.*snapshot\\s+status', points: 25 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-1',
      'ETCDCTL_API=3 etcdctl snapshot save /opt/etcd-backup.db --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key',
      'etcdctl snapshot status /opt/etcd-backup.db',
    ],
    explanation: 'Always check /etc/kubernetes/manifests/etcd.yaml for the exact PKI cert paths (--cacert, --cert, --key) before running etcdctl snapshot save.',
    docReference: 'Kubernetes Docs — Operating etcd clusters for Kubernetes',
  },
  {
    id: 'cka-07',
    certId: 'cka',
    domainId: 'cka-d2',
    title: 'Upgrade Control Plane Node with kubeadm (v1.31.2 -> v1.32.1)',
    weightPct: 7,
    durationMinutes: 10,
    difficulty: 'hard',
    contextName: 'k8s-upgrade',
    namespace: 'kube-system',
    scenario: 'Safely drain the controlplane node, upgrade kubeadm and the control plane components from v1.31.2 to v1.32.1, restart kubelet, and uncordon the node.',
    requirements: [
      'Switch to context k8s-upgrade.',
      'Drain controlplane using kubectl drain controlplane --ignore-daemonsets.',
      'Upgrade control plane using kubeadm upgrade plan and kubeadm upgrade apply v1.32.1.',
      'Restart kubelet (systemctl restart kubelet) and uncordon controlplane.',
    ],
    initialFiles: {},
    initialResources: [
      { kind: 'Node', name: 'controlplane', namespace: '', status: 'Ready', spec: { version: 'v1.31.2', role: 'control-plane' } },
      { kind: 'Node', name: 'node01', namespace: '', status: 'Ready', spec: { version: 'v1.31.2', role: 'worker' } },
    ],
    docsHintTitle: 'Upgrading kubeadm Clusters',
    docsHintSnippet: 'kubectl drain controlplane --ignore-daemonsets\napt-get install -y kubeadm=1.32.1-1.1\nkubeadm upgrade plan\nkubeadm upgrade apply v1.32.1\nsystemctl restart kubelet\nkubectl uncordon controlplane',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-upgrade', type: 'context_used', points: 15 },
      { id: 'c2', description: 'Drained controlplane node safely', type: 'command_regex', pattern: 'kubectl\\s+drain\\s+controlplane', points: 25 },
      { id: 'c3', description: 'Executed kubeadm upgrade apply v1.32.1', type: 'state_equals', target: 'kubeadm_upgraded', expectedValue: 'v1.32.1', points: 40 },
      { id: 'c4', description: 'Uncordoned controlplane after upgrade', type: 'state_equals', target: 'node:controlplane', expectedValue: 'ready', points: 20 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-upgrade',
      'kubectl drain controlplane --ignore-daemonsets',
      'apt-get install -y kubeadm=1.32.1-1.1 kubelet=1.32.1-1.1 kubectl=1.32.1-1.1',
      'kubeadm upgrade plan',
      'kubeadm upgrade apply v1.32.1',
      'systemctl restart kubelet',
      'kubectl uncordon controlplane',
    ],
    explanation: 'The official kubeadm upgrade workflow is: drain node -> upgrade kubeadm package -> kubeadm upgrade plan & apply -> upgrade kubelet & kubectl -> daemon-reload & restart kubelet -> uncordon node.',
    docReference: 'Kubernetes Docs — Upgrading kubeadm clusters',
  },
  {
    id: 'cka-08',
    certId: 'cka',
    domainId: 'cka-d2',
    title: 'Configure Least-Privilege RBAC (ServiceAccount, Role & RoleBinding)',
    weightPct: 6,
    durationMinutes: 8,
    difficulty: 'standard',
    contextName: 'k8s-prod-1',
    namespace: 'audit-ns',
    scenario: 'Create a ServiceAccount "log-reader", a Role "pod-log-role" in namespace "audit-ns" granting get, list, watch on pods and pods/log, and bind them with RoleBinding "read-logs-binding".',
    requirements: [
      'Switch to context k8s-prod-1.',
      'Create ServiceAccount log-reader in namespace audit-ns.',
      'Create Role pod-log-role in namespace audit-ns allowing get,list,watch on pods.',
      'Create RoleBinding read-logs-binding binding pod-log-role to ServiceAccount audit-ns:log-reader.',
    ],
    initialFiles: {},
    initialResources: [
      { kind: 'Namespace', name: 'audit-ns', namespace: '', status: 'Active', spec: {} },
    ],
    docsHintTitle: 'Imperative RBAC Commands',
    docsHintSnippet: 'kubectl create sa log-reader -n audit-ns\nkubectl create role pod-log-role --verb=get,list,watch --resource=pods,pods/log -n audit-ns\nkubectl create rolebinding read-logs-binding --role=pod-log-role --serviceaccount=audit-ns:log-reader -n audit-ns',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-1', type: 'context_used', points: 15 },
      { id: 'c2', description: 'Created ServiceAccount log-reader', type: 'command_regex', pattern: 'kubectl\\s+create\\s+(sa|serviceaccount)\\s+log-reader', points: 25 },
      { id: 'c3', description: 'Created Role pod-log-role with get,list,watch on pods', type: 'command_regex', pattern: 'kubectl\\s+create\\s+role\\s+pod-log-role', points: 30 },
      { id: 'c4', description: 'Created RoleBinding read-logs-binding', type: 'command_regex', pattern: 'kubectl\\s+create\\s+rolebinding\\s+read-logs-binding', points: 30 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-1',
      'kubectl create sa log-reader -n audit-ns',
      'kubectl create role pod-log-role --verb=get,list,watch --resource=pods,pods/log -n audit-ns',
      'kubectl create rolebinding read-logs-binding --role=pod-log-role --serviceaccount=audit-ns:log-reader -n audit-ns',
      'kubectl auth can-i get pods --as=system:serviceaccount:audit-ns:log-reader -n audit-ns',
    ],
    explanation: 'Using imperative kubectl create sa / role / rolebinding is the fastest error-free technique on the CKA exam, followed by kubectl auth can-i --as=... to confirm permissions.',
    docReference: 'Kubernetes Docs — Using RBAC Authorization',
  },
  {
    id: 'cka-09',
    certId: 'cka',
    domainId: 'cka-d2',
    title: 'Deploy & Manage Applications with Helm (2026 CKA Curriculum)',
    weightPct: 5,
    durationMinutes: 6,
    difficulty: 'standard',
    contextName: 'k8s-prod-2',
    namespace: 'apps',
    scenario: 'The 2026 CKA curriculum tests Helm chart lifecycle management. Update Helm repositories, install release "cache-redis" from chart bitnami/redis into namespace "apps", and remove legacy release "old-memcached".',
    requirements: [
      'Switch to context k8s-prod-2.',
      'List existing Helm releases in namespace apps.',
      'Uninstall release "old-memcached" from namespace apps.',
      'Install release "cache-redis" using bitnami/redis in namespace apps.',
    ],
    initialFiles: {},
    initialResources: [
      { kind: 'HelmRelease', name: 'old-memcached', namespace: 'apps', status: 'deployed', spec: { chart: 'bitnami/memcached-6.5.0', revision: 2 } },
    ],
    docsHintTitle: 'Helm CLI Essentials',
    docsHintSnippet: 'helm list -n apps\nhelm repo update\nhelm uninstall old-memcached -n apps\nhelm install cache-redis bitnami/redis -n apps',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-2', type: 'context_used', points: 20 },
      { id: 'c2', description: 'Uninstalled legacy Helm release old-memcached', type: 'state_equals', target: 'helm_uninstalled:old-memcached', expectedValue: 'true', points: 40 },
      { id: 'c3', description: 'Installed Helm release cache-redis in namespace apps', type: 'state_equals', target: 'helm:cache-redis', expectedValue: 'deployed', points: 40 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-2',
      'helm list -n apps',
      'helm repo update',
      'helm uninstall old-memcached -n apps',
      'helm install cache-redis bitnami/redis -n apps',
    ],
    explanation: 'Helm is an explicit objective in the 2025/2026 CKA syllabus under Cluster Architecture, Installation & Configuration. Always pass -n <namespace> to helm list/install/uninstall.',
    docReference: 'Helm Docs — Helm Install & Uninstall',
  },

  // Domain 3: Services & Networking (20%: 7+7+6 = 20%)
  {
    id: 'cka-10',
    certId: 'cka',
    domainId: 'cka-d3',
    title: 'Author Least-Privilege NetworkPolicy for Database Tier',
    weightPct: 7,
    durationMinutes: 10,
    difficulty: 'hard',
    contextName: 'k8s-prod-1',
    namespace: 'finops',
    scenario: 'In namespace "finops", pods labeled role=db listen on TCP port 5432. Create and apply a NetworkPolicy "allow-api-to-db" in netpol.yaml that restricts ingress to role=db pods ONLY from pods labeled role=api on TCP port 5432.',
    requirements: [
      'Switch to context k8s-prod-1.',
      'Edit netpol.yaml to define kind: NetworkPolicy named allow-api-to-db in namespace finops.',
      'Match podSelector role: db, policyTypes: [Ingress], and allow ingress from podSelector role: api on port 5432.',
      'Apply netpol.yaml.',
    ],
    initialFiles: {
      'netpol.yaml': `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-api-to-db
  namespace: finops
spec:
  podSelector:
    matchLabels:
      role: db
  policyTypes:
  - Ingress
  ingress: []`,
    },
    initialResources: [
      { kind: 'Pod', name: 'postgres-0', namespace: 'finops', status: 'Running', spec: { labels: 'role=db', port: 5432 } },
      { kind: 'Pod', name: 'billing-api', namespace: 'finops', status: 'Running', spec: { labels: 'role=api' } },
    ],
    docsHintTitle: 'NetworkPolicy Ingress Specification',
    docsHintSnippet: `ingress:
  - from:
    - podSelector:
        matchLabels:
          role: api
    ports:
    - protocol: TCP
      port: 5432`,
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-1', type: 'context_used', points: 15 },
      { id: 'c2', description: 'Configured podSelector role: api in netpol.yaml', type: 'file_contains', target: 'netpol.yaml', pattern: 'role:\\s*api', points: 35 },
      { id: 'c3', description: 'Restricted ingress to port 5432 in netpol.yaml', type: 'file_contains', target: 'netpol.yaml', pattern: 'port:\\s*5432', points: 25 },
      { id: 'c4', description: 'Applied netpol.yaml to cluster', type: 'state_equals', target: 'applied:netpol.yaml', expectedValue: 'true', points: 25 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-1',
      'vi netpol.yaml',
      'kubectl apply -f netpol.yaml',
    ],
    solutionManifest: {
      filename: 'netpol.yaml',
      content: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-api-to-db
  namespace: finops
spec:
  podSelector:
    matchLabels:
      role: db
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          role: api
    ports:
    - protocol: TCP
      port: 5432`,
    },
    explanation: 'NetworkPolicies default-deny any unmatched ingress once a pod is selected with policyTypes: [Ingress]. Putting podSelector and ports under the same ingress rule requires both conditions to match.',
    docReference: 'Kubernetes Docs — Network Policies',
  },
  {
    id: 'cka-11',
    certId: 'cka',
    domainId: 'cka-d3',
    title: 'Configure Gateway API HTTPRoute (2026 CKA Curriculum)',
    weightPct: 7,
    durationMinutes: 10,
    difficulty: 'hard',
    contextName: 'k8s-prod-2',
    namespace: 'store',
    scenario: 'Migrating from legacy Ingress to the 2026 Kubernetes Gateway API: an existing Gateway "prod-gateway" exists in namespace "store". Edit httproute.yaml to route traffic for hostname "shop.example.com" path "/api" to Service "store-api-svc" on port 8080, and apply it.',
    requirements: [
      'Switch to context k8s-prod-2.',
      'Inspect the existing Gateway in namespace store.',
      'Update httproute.yaml with parentRefs name: prod-gateway, hostname shop.example.com, path /api, and backendRefs name: store-api-svc port: 8080.',
      'Apply httproute.yaml.',
    ],
    initialFiles: {
      'httproute.yaml': `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: store-api-route
  namespace: store
spec:
  parentRefs:
  - name: REPLACE_GATEWAY
  hostnames:
  - "shop.example.com"
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /api
    backendRefs:
    - name: REPLACE_SERVICE
      port: 80`,
    },
    initialResources: [
      { kind: 'Gateway', name: 'prod-gateway', namespace: 'store', status: 'Programmed', spec: { gatewayClassName: 'nginx', listeners: 'HTTP:80' } },
      { kind: 'Service', name: 'store-api-svc', namespace: 'store', status: 'Active', spec: { port: 8080 } },
    ],
    docsHintTitle: 'Kubernetes Gateway API HTTPRoute',
    docsHintSnippet: 'parentRefs:\n  - name: prod-gateway\nbackendRefs:\n  - name: store-api-svc\n    port: 8080',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-2', type: 'context_used', points: 15 },
      { id: 'c2', description: 'Referenced Gateway prod-gateway in httproute.yaml', type: 'file_contains', target: 'httproute.yaml', pattern: 'name:\\s*prod-gateway', points: 30 },
      { id: 'c3', description: 'Configured backendRef store-api-svc on port 8080', type: 'file_contains', target: 'httproute.yaml', pattern: 'name:\\s*store-api-svc[\\s\\S]*port:\\s*8080', points: 35 },
      { id: 'c4', description: 'Applied httproute.yaml', type: 'state_equals', target: 'applied:httproute.yaml', expectedValue: 'true', points: 20 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-2',
      'kubectl get gateway -n store',
      'vi httproute.yaml',
      'kubectl apply -f httproute.yaml',
    ],
    solutionManifest: {
      filename: 'httproute.yaml',
      content: `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: store-api-route
  namespace: store
spec:
  parentRefs:
  - name: prod-gateway
  hostnames:
  - "shop.example.com"
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /api
    backendRefs:
    - name: store-api-svc
      port: 8080`,
    },
    explanation: 'Gateway API (gateway.networking.k8s.io/v1) is a major addition in the 2025/2026 CKA exam, separating cluster-managed Gateway resources from application-level HTTPRoute routing rules.',
    docReference: 'Kubernetes Docs — Gateway API / HTTPRoute',
  },
  {
    id: 'cka-12',
    certId: 'cka',
    domainId: 'cka-d3',
    title: 'Expose Deployment via ClusterIP Service & Verify DNS',
    weightPct: 6,
    durationMinutes: 6,
    difficulty: 'standard',
    contextName: 'k8s-prod-1',
    namespace: 'backend',
    scenario: 'Deployment "orders-deploy" runs in namespace "backend" listening on containerPort 8080. Expose it internally as a ClusterIP Service named "orders-svc" on port 80 targeting port 8080.',
    requirements: [
      'Switch to context k8s-prod-1.',
      'Expose deployment orders-deploy in namespace backend as ClusterIP Service orders-svc (port 80, target-port 8080).',
      'Verify the Service with kubectl get svc -n backend.',
    ],
    initialFiles: {},
    initialResources: [
      { kind: 'Deployment', name: 'orders-deploy', namespace: 'backend', status: '2/2 Ready', spec: { replicas: 2, containerPort: 8080 } },
    ],
    docsHintTitle: 'Exposing Deployments',
    docsHintSnippet: 'kubectl expose deployment orders-deploy -n backend --name=orders-svc --port=80 --target-port=8080 --type=ClusterIP',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-1', type: 'context_used', points: 20 },
      { id: 'c2', description: 'Created ClusterIP Service orders-svc on port 80 -> 8080', type: 'command_regex', pattern: 'kubectl\\s+expose\\s+deploy.*orders-deploy.*--name=orders-svc.*--port=80.*--target-port=8080', points: 80 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-1',
      'kubectl expose deployment orders-deploy -n backend --name=orders-svc --port=80 --target-port=8080 --type=ClusterIP',
      'kubectl get svc -n backend',
    ],
    explanation: 'kubectl expose automatically copies the Deployment’s pod selector labels onto the new Service and maps port -> targetPort cleanly.',
    docReference: 'Kubernetes Docs — Connecting Applications with Services',
  },

  // Domain 4: Workloads & Scheduling (15%: 5+5+5 = 15%)
  {
    id: 'cka-13',
    certId: 'cka',
    domainId: 'cka-d4',
    title: 'Scale Deployment & Configure HorizontalPodAutoscaler (HPA)',
    weightPct: 5,
    durationMinutes: 6,
    difficulty: 'standard',
    contextName: 'k8s-prod-1',
    namespace: 'ecommerce',
    scenario: 'Scale deployment "catalog-api" in namespace "ecommerce" to 4 replicas and create an HPA targeting 65% CPU utilization with min 2 and max 8 replicas.',
    requirements: [
      'Switch to context k8s-prod-1.',
      'Scale deployment catalog-api to 4 replicas in namespace ecommerce.',
      'Create an HPA on catalog-api with --cpu-percent=65 --min=2 --max=8.',
    ],
    initialFiles: {},
    initialResources: [
      { kind: 'Deployment', name: 'catalog-api', namespace: 'ecommerce', status: '2/2 Ready', spec: { replicas: 2, cpuRequest: '100m' } },
    ],
    docsHintTitle: 'Scaling & HPA',
    docsHintSnippet: 'kubectl scale deployment/catalog-api --replicas=4 -n ecommerce\nkubectl autoscale deployment catalog-api --cpu-percent=65 --min=2 --max=8 -n ecommerce',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-1', type: 'context_used', points: 20 },
      { id: 'c2', description: 'Scaled catalog-api deployment to 4 replicas', type: 'state_equals', target: 'replicas:catalog-api', expectedValue: '4', points: 40 },
      { id: 'c3', description: 'Configured HPA with min=2, max=8, cpu=65%', type: 'command_regex', pattern: 'kubectl\\s+autoscale\\s+deploy.*catalog-api.*--cpu-percent=65.*--min=2.*--max=8', points: 40 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-1',
      'kubectl scale deployment/catalog-api --replicas=4 -n ecommerce',
      'kubectl autoscale deployment catalog-api --cpu-percent=65 --min=2 --max=8 -n ecommerce',
    ],
    explanation: 'Remember that HPA requires CPU requests defined on the Deployment’s containers and metrics-server running in the cluster. kubectl autoscale generates an autoscaling/v2 HPA instantly.',
    docReference: 'Kubernetes Docs — HorizontalPodAutoscaler Walkthrough',
  },
  {
    id: 'cka-14',
    certId: 'cka',
    domainId: 'cka-d4',
    title: 'Schedule Pod onto Tainted GPU Node with Toleration & NodeSelector',
    weightPct: 5,
    durationMinutes: 8,
    difficulty: 'standard',
    contextName: 'k8s-prod-2',
    namespace: 'ml-jobs',
    scenario: 'Node "gpu-node01" has taint hardware=gpu:NoSchedule and label accelerator=nvidia. Update trainer-pod.yaml so pod "ml-trainer" tolerates the taint and selects accelerator: nvidia, then apply it.',
    requirements: [
      'Switch to context k8s-prod-2.',
      'Inspect node gpu-node01.',
      'Add tolerations (key: hardware, value: gpu, effect: NoSchedule) and nodeSelector (accelerator: nvidia) to trainer-pod.yaml.',
      'Apply trainer-pod.yaml.',
    ],
    initialFiles: {
      'trainer-pod.yaml': `apiVersion: v1
kind: Pod
metadata:
  name: ml-trainer
  namespace: ml-jobs
spec:
  containers:
  - name: trainer
    image: pytorch/pytorch:2.4-cuda`,
    },
    initialResources: [
      { kind: 'Node', name: 'gpu-node01', namespace: '', status: 'Ready', spec: { taints: 'hardware=gpu:NoSchedule', labels: 'accelerator=nvidia' } },
    ],
    docsHintTitle: 'Taints, Tolerations & NodeSelector',
    docsHintSnippet: `  tolerations:
  - key: "hardware"
    operator: "Equal"
    value: "gpu"
    effect: "NoSchedule"
  nodeSelector:
    accelerator: nvidia`,
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-2', type: 'context_used', points: 15 },
      { id: 'c2', description: 'Added toleration for hardware=gpu:NoSchedule in trainer-pod.yaml', type: 'file_contains', target: 'trainer-pod.yaml', pattern: 'effect:\\s*["\']?NoSchedule["\']?', points: 35 },
      { id: 'c3', description: 'Added nodeSelector accelerator: nvidia in trainer-pod.yaml', type: 'file_contains', target: 'trainer-pod.yaml', pattern: 'accelerator:\\s*nvidia', points: 30 },
      { id: 'c4', description: 'Applied trainer-pod.yaml', type: 'state_equals', target: 'applied:trainer-pod.yaml', expectedValue: 'true', points: 20 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-2',
      'kubectl describe node gpu-node01',
      'vi trainer-pod.yaml',
      'kubectl apply -f trainer-pod.yaml',
    ],
    solutionManifest: {
      filename: 'trainer-pod.yaml',
      content: `apiVersion: v1
kind: Pod
metadata:
  name: ml-trainer
  namespace: ml-jobs
spec:
  tolerations:
  - key: "hardware"
    operator: "Equal"
    value: "gpu"
    effect: "NoSchedule"
  nodeSelector:
    accelerator: nvidia
  containers:
  - name: trainer
    image: pytorch/pytorch:2.4-cuda`,
    },
    explanation: 'A toleration only ALLOWS a pod to be scheduled on a tainted node—it does not guarantee placement there. Pairing tolerations with nodeSelector or nodeAffinity pins the pod exclusively to the GPU node.',
    docReference: 'Kubernetes Docs — Taints and Tolerations',
  },
  {
    id: 'cka-15',
    certId: 'cka',
    domainId: 'cka-d4',
    title: 'Perform Rolling Update and Rollback Failed Deployment',
    weightPct: 5,
    durationMinutes: 6,
    difficulty: 'standard',
    contextName: 'k8s-prod-1',
    namespace: 'release',
    scenario: 'Deployment "billing-web" in namespace "release" was updated to a broken revision 2. Inspect rollout history and immediately roll back to revision 1, then verify rollout status.',
    requirements: [
      'Switch to context k8s-prod-1.',
      'Check rollout history for deployment billing-web in namespace release.',
      'Roll back deployment/billing-web using kubectl rollout undo.',
      'Confirm rollout completion with kubectl rollout status.',
    ],
    initialFiles: {},
    initialResources: [
      { kind: 'Deployment', name: 'billing-web', namespace: 'release', status: '1/3 Ready (Degraded)', spec: { revision: 2, image: 'billing:v2.1-buggy' } },
    ],
    docsHintTitle: 'Rolling Back a Deployment',
    docsHintSnippet: 'kubectl rollout history deployment/billing-web -n release\nkubectl rollout undo deployment/billing-web -n release\nkubectl rollout status deployment/billing-web -n release',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-1', type: 'context_used', points: 20 },
      { id: 'c2', description: 'Executed kubectl rollout undo on billing-web', type: 'command_regex', pattern: 'kubectl\\s+rollout\\s+undo\\s+deploy.*billing-web', points: 55 },
      { id: 'c3', description: 'Verified rollout status', type: 'command_regex', pattern: 'kubectl\\s+rollout\\s+status\\s+deploy.*billing-web', points: 25 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-1',
      'kubectl rollout history deployment/billing-web -n release',
      'kubectl rollout undo deployment/billing-web -n release',
      'kubectl rollout status deployment/billing-web -n release',
    ],
    explanation: 'Deployments retain ReplicaSet revision history so kubectl rollout undo reverts traffic cleanly to the previous healthy template (or a specific --to-revision=N).',
    docReference: 'Kubernetes Docs — Deployments (Rolling Back)',
  },

  // Domain 5: Storage (10%: 10% single high-weight task -> total = 30+25+20+15+10 = 100%)
  {
    id: 'cka-16',
    certId: 'cka',
    domainId: 'cka-d5',
    title: 'Provision StorageClass, PersistentVolumeClaim & Mount Volume in Pod',
    weightPct: 10,
    durationMinutes: 10,
    difficulty: 'standard',
    contextName: 'k8s-prod-1',
    namespace: 'storage-lab',
    scenario: 'Configure dynamic storage in namespace "storage-lab": edit storage-stack.yaml to create a PersistentVolumeClaim "app-data-pvc" requesting 5Gi ReadWriteOnce from StorageClass "fast-ssd", and mount it at "/var/lib/data" in pod "data-writer". Apply the manifest.',
    requirements: [
      'Switch to context k8s-prod-1.',
      'Inspect available StorageClasses using kubectl get sc.',
      'Edit storage-stack.yaml so PVC app-data-pvc requests storage: 5Gi with storageClassName: fast-ssd and accessModes: ReadWriteOnce.',
      'Ensure the pod mounts app-data-pvc at mountPath: /var/lib/data and apply storage-stack.yaml.',
    ],
    initialFiles: {
      'storage-stack.yaml': `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: app-data-pvc
  namespace: storage-lab
spec:
  storageClassName: REPLACE_SC
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: data-writer
  namespace: storage-lab
spec:
  containers:
  - name: writer
    image: busybox:1.36
    command: ["sleep", "3600"]
    volumeMounts:
    - name: data-vol
      mountPath: /tmp
  volumes:
  - name: data-vol
    persistentVolumeClaim:
      claimName: app-data-pvc`,
    },
    initialResources: [
      { kind: 'StorageClass', name: 'fast-ssd', namespace: '', status: 'Active', spec: { provisioner: 'ebs.csi.aws.com', reclaimPolicy: 'Retain', volumeBindingMode: 'WaitForFirstConsumer' } },
    ],
    docsHintTitle: 'PersistentVolumeClaims & Pod Mounts',
    docsHintSnippet: 'storageClassName: fast-ssd\nresources:\n  requests:\n    storage: 5Gi\nvolumeMounts:\n  - name: data-vol\n    mountPath: /var/lib/data',
    checks: [
      { id: 'c1', description: 'Switched to context k8s-prod-1', type: 'context_used', points: 15 },
      { id: 'c2', description: 'Configured storageClassName: fast-ssd and 5Gi in storage-stack.yaml', type: 'file_contains', target: 'storage-stack.yaml', pattern: 'storageClassName:\\s*fast-ssd[\\s\\S]*storage:\\s*5Gi', points: 40 },
      { id: 'c3', description: 'Mounted PVC at /var/lib/data in pod spec', type: 'file_contains', target: 'storage-stack.yaml', pattern: 'mountPath:\\s*/var/lib/data', points: 25 },
      { id: 'c4', description: 'Applied storage-stack.yaml', type: 'state_equals', target: 'applied:storage-stack.yaml', expectedValue: 'true', points: 20 },
    ],
    solutionCommands: [
      'kubectl config use-context k8s-prod-1',
      'kubectl get sc',
      'vi storage-stack.yaml',
      'kubectl apply -f storage-stack.yaml',
    ],
    solutionManifest: {
      filename: 'storage-stack.yaml',
      content: `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: app-data-pvc
  namespace: storage-lab
spec:
  storageClassName: fast-ssd
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 5Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: data-writer
  namespace: storage-lab
spec:
  containers:
  - name: writer
    image: busybox:1.36
    command: ["sleep", "3600"]
    volumeMounts:
    - name: data-vol
      mountPath: /var/lib/data
  volumes:
  - name: data-vol
    persistentVolumeClaim:
      claimName: app-data-pvc`,
    },
    explanation: 'StorageClasses with WaitForFirstConsumer delay PV binding until a Pod referencing the PVC is scheduled, ensuring the EBS/disk volume is provisioned in the exact Availability Zone of the Pod.',
    docReference: 'Kubernetes Docs — Dynamic Volume Provisioning & PVCs',
  },
];
