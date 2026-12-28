FROM node:22-slim AS web
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim AS data
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY database/ database/
RUN python -m database.build_ipl_db

FROM python:3.11-slim
WORKDIR /app
COPY --from=data /usr/local/ /usr/local/
COPY --from=data /app/season.duckdb .
COPY --from=web /ui/dist frontend/dist
COPY database/ database/
COPY agents/ agents/
COPY service/ service/
USER 1000:1000
EXPOSE 7860
CMD ["uvicorn","service.app:app","--host","0.0.0.0","--port","7860"]
