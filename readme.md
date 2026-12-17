# VM Interface: Virtual machine provisioning and remote control API

VM Interface is an API-first virtualization platform for creating and operating persistent virtual machines on Kubernetes. Developers, testing teams and automation systems can provision remote computers, manage disks, view displays, send keyboard and pointer input and exchange files through a common API. It provides the virtual computers and their management interfaces, while clients decide how to use them.

[Documentation](docs/README.md) · [API guide](docs/api.md) · [Validation results](docs/validation.md) · [Contributing](CONTRIBUTING.md)

**Source history:** The [provenance record](docs/provenance.md) identifies and corrects inconsistent timestamps on the original imports. Do not interpret them as evidence of development in 2025.

## What you can do

- Create and manage isolated virtual computers with persistent storage.
- Use an authorized console client to view the screen and control input.
- Transfer real files, capture screenshots and retrieve consented recordings.
- Run application testing and authorized automation through the same APIs.
- Connect to guest services through scoped, expiring private tunnels.

## Use cases

- Application testing and reproducible test environments with persistent state and recordings.
- Remote computer access and shared observation with authorized human or automation control.
- Backend infrastructure for computer-use agents, automated software workflows and private guest services.

These are examples of the platform's building blocks, not complete hosted products.

## Current status

This is a source evaluation, not a hosted production service. The hosted native KVM qualification verified Linux lifecycle, persistent storage, authorized console interaction, file exchange and recording. Native Windows and Android ARM64 execution, advanced hardware profiles and production deployment remain unverified or conditional. See the [qualification record](docs/validation.md) for exact versions, evidence and limitations.

## Get started

Read the [API guide](docs/api.md) to see how a client creates, observes and operates a virtual computer. Start with the [source and evaluation guide](TECHNICAL.md#getting-started) if you want to build or test the service yourself.

**Safety:** Full native evaluation provisions a Kubernetes cluster and requires authorized disposable hardware, compatible KVM, adequate storage and elevated privileges. Do not run it on a production workstation or an existing cluster. Review the instructions and requirements first.

## How it works

The service uses KubeVirt for VM lifecycle, QEMU/KVM for guest execution and PostgreSQL for durable account and operation state. Authorized clients use the same versioned API and console interfaces. The [technical reference](TECHNICAL.md) preserves the complete architecture, qualification table, setup commands, migration details, evidence and repository map.

## License and security

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE) and [third-party licensing](THIRD_PARTY.md). Guest images and external artifacts retain their own license terms. Report vulnerabilities using [SECURITY.md](SECURITY.md).

## GSoC 2027 prototype submissions

Submit a pull request to the [`prototype-gsoc-2027` branch](https://github.com/everhush/vm_interface/tree/prototype-gsoc-2027/PROTOTYPE), placing independent work under `PROTOTYPE/<GitHub username>/`. Submit one consolidated prototype covering the project scope. Start its PR title with `[PROTOTYPE]` (e.g. `[PROTOTYPE] your-github-username`). Include source, reproducible run/test instructions, a showcase video link and a live demo URL where applicable. Follow the [official rules](https://discord.com/channels/1576086775686893618/1576086775686893620) and the [project-specific evaluation](https://discord.com/channels/1576086775686893618/1576595608565850123). Do not submit prototypes against the default development branch.

Automated submission validation limits: at most 500 changed files, 25 MiB per file (including showcase videos), and 50 MiB total per submission directory. Validation runs via PR comments (`issue_comment`), manual dispatch, and scheduled fallback reconciliation.
