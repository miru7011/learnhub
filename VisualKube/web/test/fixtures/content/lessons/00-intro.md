---
step: 0
slug: intro
title: "픽스처 소개"
subtitle: "테스트용 0단계"
level: "초급"
duration: "30분"
objectives:
  - "첫째 목표"
  - "둘째 목표"
  - "셋째 목표"
diagram: "step00-intro.svg"
diagramAlt: "픽스처 다이어그램"
diagramCaption: "그림 0-1. 픽스처"
tags: ["setup", "kind"]
quiz:
  - question: "Q1?"
    options: ["a", "b", "c", "d"]
    answer: 0
    explanation: "e1"
  - question: "Q2?"
    options: ["a", "b", "c", "d"]
    answer: 1
    explanation: "e2"
  - question: "Q3?"
    options: ["a", "b", "c", "d"]
    answer: 2
    explanation: "e3"
  - question: "Q4?"
    options: ["a", "b", "c", "d"]
    answer: 3
    explanation: "e4"
---

## 핵심 개념

본문 `kubectl` 소개.

![픽스처 그림](/diagrams/step00-intro.svg)

### 하위 개념

> [!TIP]
> 팁 내용입니다.

## 비유로 이해하기

비유.

## 실습

```bash
# 클러스터 만들기
kind create cluster
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: demo
```

## 자주 하는 실수

| 실수 | 해결 |
| --- | --- |
| A | B |

## 정리

- [x] 완료 항목
- [ ] 미완료 항목
