import { LabTask } from '../types/exam';

export const CLOUD_HANDS_ON_LABS: LabTask[] = [
  // Terraform Hands-On Time-Boxed Labs (4 labs)
  {
    id: 'tf-lab-01',
    certId: 'terraform',
    domainId: 'tf-d7',
    title: 'Configure S3 Remote Backend with Native 2026 State Locking',
    weightPct: 100,
    durationMinutes: 12,
    difficulty: 'standard',
    contextName: 'tf-prod-env',
    namespace: 'default',
    scenario: 'Migrate a local Terraform project to an encrypted Amazon S3 remote backend ("corp-tfstate-prod") using Terraform 1.10+ native S3 state locking (use_lockfile = true), then initialize and validate.',
    requirements: [
      'Edit backend.tf to configure backend "s3" with bucket = "corp-tfstate-prod", encrypt = true, and use_lockfile = true.',
      'Run terraform init to initialize the backend.',
      'Run terraform validate to verify syntax.',
    ],
    initialFiles: {
      'backend.tf': `terraform {
  required_version = ">= 1.10.0"
  backend "s3" {
    bucket = "REPLACE_BUCKET"
    key    = "network/terraform.tfstate"
    region = "us-east-1"
  }
}`,
      'main.tf': `resource "aws_vpc" "core" {
  cidr_block = "10.0.0.0/16"
}`,
    },
    initialResources: [
      { kind: 'aws_vpc', name: 'core', namespace: 'default', status: 'managed', spec: { cidr: '10.0.0.0/16' } },
    ],
    docsHintTitle: 'Terraform S3 Backend (Native Lockfile)',
    docsHintSnippet: `backend "s3" {
  bucket       = "corp-tfstate-prod"
  key          = "network/terraform.tfstate"
  region       = "us-east-1"
  encrypt      = true
  use_lockfile = true
}`,
    checks: [
      { id: 'c1', description: 'Set S3 bucket to corp-tfstate-prod with encrypt = true', type: 'file_contains', target: 'backend.tf', pattern: 'bucket\\s*=\\s*"corp-tfstate-prod"[\\s\\S]*encrypt\\s*=\\s*true', points: 35 },
      { id: 'c2', description: 'Enabled native S3 locking with use_lockfile = true', type: 'file_contains', target: 'backend.tf', pattern: 'use_lockfile\\s*=\\s*true', points: 30 },
      { id: 'c3', description: 'Executed terraform init and terraform validate', type: 'state_equals', target: 'tf_validate', expectedValue: 'true', points: 35 },
    ],
    solutionCommands: [
      'vi backend.tf',
      'terraform init',
      'terraform validate',
    ],
    explanation: 'Terraform 1.10+ supports native S3 state locking via use_lockfile = true without needing a DynamoDB table, paired with encrypt = true for server-side encryption at rest.',
    docReference: 'Terraform Docs — S3 Backend Configuration',
  },
  {
    id: 'tf-lab-02',
    certId: 'terraform',
    domainId: 'tf-d4',
    title: 'Config-Driven Import & Safe State Refactoring (moved Block)',
    weightPct: 100,
    durationMinutes: 15,
    difficulty: 'hard',
    contextName: 'tf-prod-env',
    namespace: 'default',
    scenario: 'Bring an existing production S3 bucket ("legacy-audit-bucket") under Terraform management using a declarative import {} block, refactor aws_subnet.app -> aws_subnet.private_app via a moved {} block, and run terraform plan.',
    requirements: [
      'Add an import {} block in main.tf targeting to = aws_s3_bucket.audit and id = "legacy-audit-bucket".',
      'Add a moved {} block from aws_subnet.app to aws_subnet.private_app.',
      'Run terraform init and terraform plan to verify the plan.',
    ],
    initialFiles: {
      'main.tf': `resource "aws_s3_bucket" "audit" {
  bucket = "legacy-audit-bucket"
}

resource "aws_subnet" "private_app" {
  vpc_id     = "vpc-0a1b2c3d"
  cidr_block = "10.0.10.0/24"
}`,
    },
    initialResources: [
      { kind: 'aws_subnet', name: 'app', namespace: 'default', status: 'managed', spec: { cidr: '10.0.10.0/24' } },
    ],
    docsHintTitle: 'Declarative import & moved Blocks',
    docsHintSnippet: `import {
  to = aws_s3_bucket.audit
  id = "legacy-audit-bucket"
}
moved {
  from = aws_subnet.app
  to   = aws_subnet.private_app
}`,
    checks: [
      { id: 'c1', description: 'Declared import {} block for aws_s3_bucket.audit', type: 'file_contains', target: 'main.tf', pattern: 'import\\s*\\{[\\s\\S]*to\\s*=\\s*aws_s3_bucket\\.audit[\\s\\S]*id\\s*=\\s*"legacy-audit-bucket"', points: 40 },
      { id: 'c2', description: 'Declared moved {} block from aws_subnet.app to aws_subnet.private_app', type: 'file_contains', target: 'main.tf', pattern: 'moved\\s*\\{[\\s\\S]*from\\s*=\\s*aws_subnet\\.app[\\s\\S]*to\\s*=\\s*aws_subnet\\.private_app', points: 35 },
      { id: 'c3', description: 'Verified changes with terraform plan', type: 'state_equals', target: 'tf_plan', expectedValue: 'true', points: 25 },
    ],
    solutionCommands: [
      'vi main.tf',
      'terraform init',
      'terraform plan',
    ],
    explanation: 'Declarative import {} and moved {} blocks allow team-reviewed, version-controlled state imports and refactoring without running risky local CLI state mutations.',
    docReference: 'Terraform Docs — Config-Driven Import & Refactoring',
  },
  {
    id: 'tf-lab-03',
    certId: 'terraform',
    domainId: 'tf-d8',
    title: 'Fix HCL Syntax, Add for_each & Lifecycle prevent_destroy',
    weightPct: 100,
    durationMinutes: 12,
    difficulty: 'standard',
    contextName: 'tf-prod-env',
    namespace: 'default',
    scenario: 'Fix the syntax error in main.tf, protect the production RDS resource with lifecycle { prevent_destroy = true }, format with terraform fmt, validate, and plan.',
    requirements: [
      'Remove the invalid BROKEN_SYNTAX line in main.tf.',
      'Add a lifecycle { prevent_destroy = true } block inside aws_db_instance.prod.',
      'Run terraform fmt, terraform validate, and terraform plan.',
    ],
    initialFiles: {
      'main.tf': `resource "aws_db_instance" "prod" {
  identifier     = "prod-orders-db"
  engine         = "postgres"
  instance_class = "db.r6g.large"
  BROKEN_SYNTAX  = true
}`,
    },
    initialResources: [],
    docsHintTitle: 'Lifecycle Meta-Argument',
    docsHintSnippet: `  lifecycle {
    prevent_destroy = true
  }`,
    checks: [
      { id: 'c1', description: 'Added lifecycle { prevent_destroy = true } in main.tf', type: 'file_contains', target: 'main.tf', pattern: 'prevent_destroy\\s*=\\s*true', points: 45 },
      { id: 'c2', description: 'Formatted HCL with terraform fmt', type: 'state_equals', target: 'tf_fmt', expectedValue: 'true', points: 20 },
      { id: 'c3', description: 'Passed terraform validate after fixing syntax error', type: 'state_equals', target: 'tf_validate', expectedValue: 'true', points: 35 },
    ],
    solutionCommands: [
      'vi main.tf # remove BROKEN_SYNTAX and add lifecycle { prevent_destroy = true }',
      'terraform fmt',
      'terraform validate',
      'terraform plan',
    ],
    explanation: 'terraform validate catches invalid provider arguments offline before hitting cloud APIs, and prevent_destroy guards critical stateful infrastructure against accidental deletion.',
    docReference: 'Terraform Docs — Lifecycle Meta-Argument',
  },
  {
    id: 'tf-lab-04',
    certId: 'terraform',
    domainId: 'tf-d5',
    title: 'Wire Child Module Outputs & Workspaces Workflow',
    weightPct: 100,
    durationMinutes: 12,
    difficulty: 'standard',
    contextName: 'tf-prod-env',
    namespace: 'default',
    scenario: 'Create and switch to a new Terraform CLI workspace named "staging", expose the child module vpc output "vpc_id" in outputs.tf, and run terraform plan.',
    requirements: [
      'Create and select workspace "staging" using terraform workspace new staging.',
      'Edit outputs.tf so output "network_vpc_id" sets value = module.vpc.vpc_id.',
      'Run terraform plan.',
    ],
    initialFiles: {
      'outputs.tf': `output "network_vpc_id" {
  description = "Primary VPC ID from child module"
  value       = "REPLACE_ME"
}`,
    },
    initialResources: [],
    docsHintTitle: 'Module Outputs & CLI Workspaces',
    docsHintSnippet: 'terraform workspace new staging\nvalue = module.vpc.vpc_id',
    checks: [
      { id: 'c1', description: 'Created and switched to workspace staging', type: 'state_equals', target: 'tf_workspace', expectedValue: 'staging', points: 40 },
      { id: 'c2', description: 'Referenced module.vpc.vpc_id in outputs.tf', type: 'file_contains', target: 'outputs.tf', pattern: 'value\\s*=\\s*module\\.vpc\\.vpc_id', points: 40 },
      { id: 'c3', description: 'Executed terraform plan', type: 'state_equals', target: 'tf_plan', expectedValue: 'true', points: 20 },
    ],
    solutionCommands: [
      'terraform workspace new staging',
      'vi outputs.tf # set value = module.vpc.vpc_id',
      'terraform plan',
    ],
    explanation: 'Child module outputs are referenced as module.<MODULE_NAME>.<OUTPUT_NAME>, and CLI workspaces maintain isolated state files per environment.',
    docReference: 'Terraform Docs — Modules & Workspaces',
  },

  // AWS Solutions Architect Hands-On Time-Boxed Labs (4 labs)
  {
    id: 'aws-lab-01',
    certId: 'aws-saa',
    domainId: 'aws-d1',
    title: 'Harden S3 Bucket Policy: Enforce TLS-Only & Block Public Access',
    weightPct: 100,
    durationMinutes: 12,
    difficulty: 'standard',
    contextName: 'aws-prod-us-east-1',
    namespace: 'default',
    scenario: 'Audit bucket "corp-audit-logs-prod" must reject any plain HTTP traffic (aws:SecureTransport=false) and have Public Access Block enabled via AWS CLI.',
    requirements: [
      'Edit bucket-policy.json to add an explicit Deny with Condition Bool aws:SecureTransport = false.',
      'Apply the policy via aws s3api put-bucket-policy --bucket corp-audit-logs-prod --policy file://bucket-policy.json.',
      'Enable S3 Block Public Access using aws s3api put-public-access-block --bucket corp-audit-logs-prod.',
    ],
    initialFiles: {
      'bucket-policy.json': `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "EnforceHTTPSOnly",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::corp-audit-logs-prod",
        "arn:aws:s3:::corp-audit-logs-prod/*"
      ],
      "Condition": {
        "Bool": {
          "aws:SecureTransport": "REPLACE_ME"
        }
      }
    }
  ]
}`,
    },
    initialResources: [
      { kind: 'S3Bucket', name: 'corp-audit-logs-prod', namespace: 'us-east-1', status: 'Active', spec: { publicAccessBlocked: false } },
    ],
    docsHintTitle: 'S3 TLS Enforcement & Public Access Block',
    docsHintSnippet: '"aws:SecureTransport": "false"\naws s3api put-bucket-policy --bucket corp-audit-logs-prod --policy file://bucket-policy.json\naws s3api put-public-access-block --bucket corp-audit-logs-prod --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true',
    checks: [
      { id: 'c1', description: 'Configured aws:SecureTransport = false in bucket-policy.json', type: 'file_contains', target: 'bucket-policy.json', pattern: '"aws:SecureTransport"\\s*:\\s*"false"', points: 40 },
      { id: 'c2', description: 'Applied bucket policy via aws s3api put-bucket-policy', type: 'command_regex', pattern: 'aws\\s+s3api\\s+put-bucket-policy.*corp-audit-logs-prod', points: 30 },
      { id: 'c3', description: 'Enabled S3 Block Public Access via aws s3api put-public-access-block', type: 'command_regex', pattern: 'aws\\s+s3api\\s+put-public-access-block.*corp-audit-logs-prod', points: 30 },
    ],
    solutionCommands: [
      'vi bucket-policy.json # set "aws:SecureTransport": "false"',
      'aws s3api put-bucket-policy --bucket corp-audit-logs-prod --policy file://bucket-policy.json',
      'aws s3api put-public-access-block --bucket corp-audit-logs-prod --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true',
    ],
    explanation: 'Combining an explicit Deny on aws:SecureTransport=false with S3 Block Public Access enforces both encryption-in-transit and zero unintended public exposure.',
    docReference: 'Amazon S3 — Security Best Practices',
  },
  {
    id: 'aws-lab-02',
    certId: 'aws-saa',
    domainId: 'aws-d1',
    title: 'Author Cross-Account IAM Role Trust Policy with ExternalId',
    weightPct: 100,
    durationMinutes: 12,
    difficulty: 'hard',
    contextName: 'aws-prod-us-east-1',
    namespace: 'default',
    scenario: 'A monitoring partner (AWS Account 999988887777) needs a cross-account IAM role "VendorReadOnlyRole" protected against the confused deputy attack with ExternalId "partner-ext-2026".',
    requirements: [
      'Edit trust-policy.json to allow sts:AssumeRole from arn:aws:iam::999988887777:root with Condition StringEquals sts:ExternalId = partner-ext-2026.',
      'Create the IAM role using aws iam create-role --role-name VendorReadOnlyRole --assume-role-policy-document file://trust-policy.json.',
      'Attach CloudWatchReadOnlyAccess via aws iam attach-role-policy.',
    ],
    initialFiles: {
      'trust-policy.json': `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::999988887777:root" },
      "Action": "sts:AssumeRole",
      "Condition": {
        "StringEquals": {
          "sts:ExternalId": "REPLACE_EXTERNAL_ID"
        }
      }
    }
  ]
}`,
    },
    initialResources: [],
    docsHintTitle: 'IAM Cross-Account Role with ExternalId',
    docsHintSnippet: '"sts:ExternalId": "partner-ext-2026"\naws iam create-role --role-name VendorReadOnlyRole --assume-role-policy-document file://trust-policy.json\naws iam attach-role-policy --role-name VendorReadOnlyRole --policy-arn arn:aws:iam::aws:policy/CloudWatchReadOnlyAccess',
    checks: [
      { id: 'c1', description: 'Set sts:ExternalId to partner-ext-2026 in trust-policy.json', type: 'file_contains', target: 'trust-policy.json', pattern: '"sts:ExternalId"\\s*:\\s*"partner-ext-2026"', points: 40 },
      { id: 'c2', description: 'Created IAM role VendorReadOnlyRole via aws iam create-role', type: 'command_regex', pattern: 'aws\\s+iam\\s+create-role.*VendorReadOnlyRole', points: 35 },
      { id: 'c3', description: 'Attached least-privilege read-only policy to role', type: 'command_regex', pattern: 'aws\\s+iam\\s+attach-role-policy.*VendorReadOnlyRole', points: 25 },
    ],
    solutionCommands: [
      'vi trust-policy.json',
      'aws iam create-role --role-name VendorReadOnlyRole --assume-role-policy-document file://trust-policy.json',
      'aws iam attach-role-policy --role-name VendorReadOnlyRole --policy-arn arn:aws:iam::aws:policy/CloudWatchReadOnlyAccess',
    ],
    explanation: 'ExternalId ensures a third-party SaaS vendor can only assume your role when acting specifically on your behalf, preventing the confused deputy vulnerability.',
    docReference: 'AWS IAM — Cross-Account Access & ExternalId',
  },
  {
    id: 'aws-lab-03',
    certId: 'aws-saa',
    domainId: 'aws-d4',
    title: 'Eliminate NAT Gateway S3 Egress Charges via Gateway VPC Endpoint',
    weightPct: 100,
    durationMinutes: 10,
    difficulty: 'standard',
    contextName: 'aws-prod-us-east-1',
    namespace: 'default',
    scenario: 'Private subnets (route table rtb-09priv11) in VPC vpc-0prod99 are paying $1,800/mo in NAT Gateway fees transferring data to S3. Provision a free Gateway VPC Endpoint for com.amazonaws.us-east-1.s3.',
    requirements: [
      'Verify AWS caller identity via aws sts get-caller-identity.',
      'Create a Gateway VPC Endpoint for com.amazonaws.us-east-1.s3 attached to vpc-0prod99 and route table rtb-09priv11.',
    ],
    initialFiles: {},
    initialResources: [],
    docsHintTitle: 'AWS CLI — Create S3 Gateway VPC Endpoint',
    docsHintSnippet: 'aws ec2 create-vpc-endpoint --vpc-id vpc-0prod99 --vpc-endpoint-type Gateway --service-name com.amazonaws.us-east-1.s3 --route-table-ids rtb-09priv11',
    checks: [
      { id: 'c1', description: 'Verified AWS CLI account identity', type: 'command_regex', pattern: 'aws\\s+sts\\s+get-caller-identity', points: 20 },
      { id: 'c2', description: 'Created Gateway VPC Endpoint for S3 on vpc-0prod99 & rtb-09priv11', type: 'command_regex', pattern: 'aws\\s+ec2\\s+create-vpc-endpoint.*vpc-0prod99.*com\\.amazonaws\\.us-east-1\\.s3.*rtb-09priv11', points: 80 },
    ],
    solutionCommands: [
      'aws sts get-caller-identity',
      'aws ec2 create-vpc-endpoint --vpc-id vpc-0prod99 --vpc-endpoint-type Gateway --service-name com.amazonaws.us-east-1.s3 --route-table-ids rtb-09priv11',
    ],
    explanation: 'Gateway VPC Endpoints inject a prefix-list route for S3 directly into the private route table, bypassing NAT Gateways completely with $0 hourly and $0 per-GB charges.',
    docReference: 'Amazon VPC — Gateway VPC Endpoints',
  },
  {
    id: 'aws-lab-04',
    certId: 'aws-saa',
    domainId: 'aws-d2',
    title: 'Promote RDS Multi-AZ & Configure Automated Backup Retention',
    weightPct: 100,
    durationMinutes: 10,
    difficulty: 'standard',
    contextName: 'aws-prod-us-east-1',
    namespace: 'default',
    scenario: 'Production database "orders-postgres-prod" is currently Single-AZ with 1-day backup retention. Enable Multi-AZ high availability, set automated backup retention to 14 days, and apply immediately.',
    requirements: [
      'Inspect RDS configuration or run aws rds modify-db-instance for orders-postgres-prod.',
      'Pass --multi-az, --backup-retention-period 14, and --apply-immediately.',
    ],
    initialFiles: {},
    initialResources: [],
    docsHintTitle: 'AWS CLI — Modify RDS DB Instance',
    docsHintSnippet: 'aws rds modify-db-instance --db-instance-identifier orders-postgres-prod --multi-az --backup-retention-period 14 --apply-immediately',
    checks: [
      { id: 'c1', description: 'Enabled Multi-AZ on orders-postgres-prod', type: 'command_regex', pattern: 'aws\\s+rds\\s+modify-db-instance.*orders-postgres-prod.*--multi-az', points: 55 },
      { id: 'c2', description: 'Configured 14-day backup retention with --apply-immediately', type: 'command_regex', pattern: '--backup-retention-period\\s+14.*--apply-immediately|--apply-immediately.*--backup-retention-period\\s+14', points: 45 },
    ],
    solutionCommands: [
      'aws rds modify-db-instance --db-instance-identifier orders-postgres-prod --multi-az --backup-retention-period 14 --apply-immediately',
    ],
    explanation: 'Enabling --multi-az provisions a synchronous standby in another Availability Zone with automatic DNS failover (RPO=0), and 14-day retention enables Point-in-Time Recovery across two weeks.',
    docReference: 'Amazon RDS — Modifying an Amazon RDS DB Instance',
  },
];
