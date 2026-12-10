PYTHON ?= .venv/bin/python
DEPLOY_PYTHON ?= python3

.DEFAULT_GOAL := help

.PHONY: help deploy status logs up format lint build test check

help:
	@echo "make deploy — update the application on beelink over SSH"
	@echo "make status — inspect the server container"
	@echo "make logs   — read recent server logs"
	@echo "make up     — build and start Docker locally"
	@echo "make check  — run linters, formatting checks, build, and tests"

deploy status logs:
	$(DEPLOY_PYTHON) scripts/deploy.py $@

up:
	sh scripts/server.sh

format:
	npm --prefix frontend run format
	$(PYTHON) -m ruff check --fix backend tests scripts
	$(PYTHON) -m ruff format backend tests scripts

lint:
	npm --prefix frontend run lint
	npm --prefix frontend run format:check
	$(PYTHON) -m ruff check backend tests scripts
	$(PYTHON) -m ruff format --check backend tests scripts

build:
	npm --prefix frontend run build

test:
	$(PYTHON) -m unittest discover -s backend
	$(PYTHON) -m unittest discover -s tests -p 'test_*.py'
	npm --prefix frontend test

check: lint build test
