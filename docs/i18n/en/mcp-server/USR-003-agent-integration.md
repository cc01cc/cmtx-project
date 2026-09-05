---
title: "Agent Integration"
category: guide
sidebar_group: "AI Agent（MCP）"
lang: en
---

# Agent Integration

> This document is intended for the end users of the MCP Server: AI Agents. Provide this document to the Agent or let it read it directly.

## 1. Why MCP Server?

AI Agents face the same pain points as humans when writing or editing Markdown:

- **Upload barrier**: Images need to be uploaded to cloud storage, but the AI should not hold cloud credentials
- **Reference updates**: After uploading, image references in Markdown need to be updated accordingly
- **Cleanup maintenance**: Unused images need to be detected and safely deleted
- **Presigned URLs**: Images in private buckets require temporary access links

The CMTX MCP Server acts as a **capability delegation layer**: the AI describes intent ("upload all local images and update references"), while CMTX handles credentials and privileged operations.

## 2. Automatic Image Upload

```
User: "Upload all local images in docs/ to cloud storage and update Markdown references"
Agent: Calls upload.run with the configured storage credentials
```

## 3. Image Usage Analysis

```
User: "Which files reference logo.png?"
Agent: Calls find.filesReferencingImage to get the list
```

## 4. Safe Cleanup

```
User: "Remove all unused images from the assets/ directory"
Agent: Calls scan.analyze to identify unused images, then delete.image with force=false for each
```

## 5. Cross-Provider Transfer

```
User: "Transfer images from Aliyun OSS to Tencent COS"
Agent: Calls transfer.execute to move assets between providers
```
