# VM Interface: Virtual machine provisioning and remote control API

An API-first platform for provisioning and managing persistent virtual machines on Kubernetes, with remote desktop access, file sharing and networking.

Developers, testing teams and automation systems can provision remote computers, manage disks, view displays, send keyboard and pointer input and exchange files through a common API. It provides the virtual computers and their management interfaces, while clients decide how to use them.

[Documentation](docs/README.md) · [API guide](docs/api.md) · [Validation results](docs/validation.md) · [Contributing](CONTRIBUTING.md) · [AI usage policy](https://everhush.org/ai-policy)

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
