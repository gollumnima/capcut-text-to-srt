import fs from "fs"; 
import path from "path";
import os from "os";
import readline from "readline/promises";
import { stdin as input, stdout as output } from "process";
import { search } from "@inquirer/prompts";

const CAPCUT_PROJECT_ROOT = path.join(
  os.homedir(),
  "Movies",
  "CapCut",
  "User Data",
  "Projects",
  "com.lveditor.draft"
);

const getCapCutProjects = () => {
  if (!fs.existsSync(CAPCUT_PROJECT_ROOT)) {
    throw new Error(
      `CapCut 프로젝트 폴더를 찾지 못했습니다.\n${CAPCUT_PROJECT_ROOT}`
    );
  }

  return fs
    .readdirSync(CAPCUT_PROJECT_ROOT, {
      withFileTypes: true,
    })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const projectPath = path.join(
        CAPCUT_PROJECT_ROOT,
        entry.name
      );

      const draftPath = path.join(
        projectPath,
        "draft_info.json"
      );

      if (!fs.existsSync(draftPath)) {
        return null;
      }

      const stat = fs.statSync(draftPath);

      return {
        name: entry.name,
        projectPath,
        draftPath,
        updatedAt: stat.mtime,
      };
    })
    .filter(Boolean)
    // 최근 수정한 프로젝트부터 표시
    .sort(
      (a, b) =>
        b.updatedAt.getTime() - a.updatedAt.getTime()
    );
}

const selectProject = async (projects) => {
  const selectedProject = await search({
    message: "변환할 CapCut 프로젝트를 선택하세요.",
    source: async (term = "") => {
      const keyword = term.trim().toLowerCase();

      return projects
        .filter((project) =>
          project.name.toLowerCase().includes(keyword)
        )
        .map((project) => ({
          name: project.name,
          value: project,
          description: `수정: ${project.updatedAt.toLocaleString("ko-KR")}`,
        }));
    },
  });

  return selectedProject;
}

const loadProjectJson = (draftPath) => {
  try {
    const content = fs.readFileSync(draftPath, "utf8");
    return JSON.parse(content);
  } catch (error) {
    throw new Error(
      `draft_info.json을 읽지 못했습니다: ${error.message}`
    );
  }
}

const sanitizeFileName = (fileName) => {
  return fileName.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_");
}

const saveSrt = (projectName, srt) => {
  const outputPath = path.join(
    os.homedir(),
    "Downloads",
    `${sanitizeFileName(projectName)}.srt`
  );

  fs.writeFileSync(outputPath, srt, "utf8");

  return outputPath;
}

const findTextTracks = (project) => {
  return (project.tracks ?? [])
    .map((track, index) => ({
      index,
      type: track.type,
      segmentCount: track.segments?.length ?? 0,
    }))
    .filter((track) => track.type === "text");
}

const extractText = (material) => {
  if (typeof material?.content !== "string") {
    return "";
  }

  try {
    const content = JSON.parse(material.content);
    return content.text ?? "";
  } catch {
    return material.content;
  }
};

const toSrtTime = (microseconds) => {
  const milliseconds = Math.max(
    0,
    Math.round(microseconds / 1000)
  );

  const hours = Math.floor(milliseconds / 3_600_000);
  const minutes = Math.floor(
    (milliseconds % 3_600_000) / 60_000
  );
  const seconds = Math.floor(
    (milliseconds % 60_000) / 1000
  );
  const millis = milliseconds % 1000;

  return (
    `${String(hours).padStart(2, "0")}:` +
    `${String(minutes).padStart(2, "0")}:` +
    `${String(seconds).padStart(2, "0")},` +
    `${String(millis).padStart(3, "0")}`
  );
};

const convertCapCutTextToSrt = (
  project,
  trackIndex
) => {
  const textTrack = project.tracks?.[trackIndex];

  if (!textTrack) {
    throw new Error(
      `tracks[${trackIndex}]가 존재하지 않습니다.`
    );
  }

  if (textTrack.type !== "text") {
    throw new Error(
      `tracks[${trackIndex}]는 text 트랙이 아닙니다.`
    );
  }

  const textMaterials = new Map(
    (project.materials?.texts ?? []).map(
      (material) => [material.id, material]
    )
  );

  const subtitles = (textTrack.segments ?? [])
    .map((segment) => {
      const material = textMaterials.get(
        segment.material_id
      );

      if (!material) {
        console.warn(
          `연결된 텍스트를 찾지 못했습니다: ${segment.material_id}`
        );
        return null;
      }

      const text = extractText(material)
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .replace(/\u200b/g, "")
        .trim();

      const start = Number(
        segment.target_timerange?.start
      );

      const duration = Number(
        segment.target_timerange?.duration
      );

      if (
        !text ||
        !Number.isFinite(start) ||
        !Number.isFinite(duration) ||
        duration <= 0
      ) {
        return null;
      }

      return {
        text,
        start,
        end: start + duration,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.start - b.start);

  return subtitles
    .map((subtitle, index) => {
      return [
        index + 1,
        `${toSrtTime(subtitle.start)} --> ${toSrtTime(
          subtitle.end
        )}`,
        subtitle.text,
        "",
      ].join("\n");
    })
    .join("\n");
};

const main = async () => {
  try {
    const projects = getCapCutProjects();

    if (projects.length === 0) {
      throw new Error(
        "변환할 수 있는 CapCut 프로젝트를 찾지 못했습니다."
      );
    }

    const selectedProject = await selectProject(projects);

    console.log(`\n선택한 프로젝트: ${selectedProject.name}`);
    console.log(`파일: ${selectedProject.draftPath}`);

    const json = loadProjectJson(
      selectedProject.draftPath
    );

    const textTracks = findTextTracks(json);

    console.log("\n발견된 텍스트 트랙:");
    console.table(textTracks);

    if (textTracks.length === 0) {
      throw new Error(
        "선택한 프로젝트에서 텍스트 트랙을 찾지 못했습니다."
      );
    }

    const mainSubtitleTrack = [...textTracks].sort(
      (a, b) => b.segmentCount - a.segmentCount
    )[0];

    const subtitleTrackIndex =
      mainSubtitleTrack.index;

    console.log(
      `메인 자막 트랙: tracks[${subtitleTrackIndex}] ` +
        `(${mainSubtitleTrack.segmentCount}개)`
    );

    const srt = convertCapCutTextToSrt(
      json,
      subtitleTrackIndex
    );

    if (!srt.trim()) {
      throw new Error(
        "변환된 자막 내용이 없습니다."
      );
    }

    const outputPath = saveSrt(
      selectedProject.name,
      srt
    );

    console.log("\n✅ SRT 변환 완료!");
    console.log(`저장 경로: ${outputPath}`);
  } catch (error) {
    console.error("\n❌ 변환 실패");
    console.error(error.message);
    process.exitCode = 1;
  }
}

main();