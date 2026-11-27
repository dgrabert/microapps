#!/usr/bin/env bash
set -Eeuo pipefail

SDK_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ROOT_DIR=$(cd "$SDK_DIR/.." && pwd)
RC_TOOL="$ROOT_DIR/scripts/sdk-rc"
PACKAGE_NAME="@virti/microapp-sdk"

fail() {
    printf 'release: FAIL: %s\n' "$*" >&2
    exit 1
}

usage() {
    printf '%s\n' \
        "uso:" \
        "  $0 prepare VERSION [--out /tmp/sdk-rc]" \
        "  $0 verify --rc /tmp/sdk-rc/TREE" \
        "  $0 publish --rc /tmp/sdk-rc/TREE --run-id RUN [--confirm VERSION]" >&2
    exit 2
}

valid_version() {
    [[ "$1" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?$ ]]
}

semver_greater() {
    local left=$1 right=$2 left_core right_core left_pre="" right_pre=""
    local index left_value right_value
    local -a left_parts right_parts left_pre_parts right_pre_parts
    left_core=${left%%-*}
    right_core=${right%%-*}
    [[ "$left" == *-* ]] && left_pre=${left#*-}
    [[ "$right" == *-* ]] && right_pre=${right#*-}
    IFS=. read -r -a left_parts <<< "$left_core"
    IFS=. read -r -a right_parts <<< "$right_core"
    for index in 0 1 2; do
        (( 10#${left_parts[$index]} > 10#${right_parts[$index]} )) && return 0
        (( 10#${left_parts[$index]} < 10#${right_parts[$index]} )) && return 1
    done
    [[ -z "$left_pre" && -n "$right_pre" ]] && return 0
    [[ -n "$left_pre" && -z "$right_pre" ]] && return 1
    [[ -z "$left_pre" ]] && return 1
    IFS=. read -r -a left_pre_parts <<< "$left_pre"
    IFS=. read -r -a right_pre_parts <<< "$right_pre"
    for ((index = 0; index < ${#left_pre_parts[@]} || index < ${#right_pre_parts[@]}; index++)); do
        left_value=${left_pre_parts[$index]-}
        right_value=${right_pre_parts[$index]-}
        [[ -z "$left_value" ]] && return 1
        [[ -z "$right_value" ]] && return 0
        [[ "$left_value" == "$right_value" ]] && continue
        if [[ "$left_value" =~ ^[0-9]+$ && "$right_value" =~ ^[0-9]+$ ]]; then
            (( 10#$left_value > 10#$right_value )) && return 0 || return 1
        fi
        [[ "$left_value" =~ ^[0-9]+$ ]] && return 1
        [[ "$right_value" =~ ^[0-9]+$ ]] && return 0
        [[ "$left_value" > "$right_value" ]] && return 0 || return 1
    done
    return 1
}

argument() {
    local name=$1
    shift
    while (( $# > 0 )); do
        if [[ "$1" == "$name" ]]; then
            (( $# >= 2 )) || fail "$name exige valor"
            printf '%s\n' "$2"
            return 0
        fi
        shift
    done
    return 1
}

assert_rc_path() {
    local rc
    rc=$(realpath -e "$1") || fail "RC inexistente: $1"
    [[ "$rc" == /tmp/sdk-rc/* && -d "$rc" && ! -L "$rc" ]] \
        || fail "RC deve ser diretorio real sob /tmp/sdk-rc"
    printf '%s\n' "$rc"
}

prepare() {
    (( $# == 1 || $# == 3 )) || usage
    local version=$1
    shift
    local out=/tmp/sdk-rc
    if (( $# > 0 )); then
        [[ "$1" == "--out" && $# == 2 ]] || usage
        out=$2
    fi
    valid_version "$version" || fail "versao SemVer invalida: $version"
    [[ -x "$RC_TOOL" ]] || fail "ferramenta RC indisponivel: $RC_TOOL"
    [[ "$(jq -er '.name' "$SDK_DIR/deno.json")" == "$PACKAGE_NAME" ]] \
        || fail "deno.json nao declara $PACKAGE_NAME"

    local temporary current
    temporary=$(mktemp "$SDK_DIR/.deno.json.release.XXXXXX")
    trap 'rm -f -- "$temporary"' EXIT
    jq --arg version "$version" '.version = $version' "$SDK_DIR/deno.json" \
        > "$temporary"
    [[ "$(jq -er '.version' "$temporary")" == "$version" ]] \
        || fail "nao foi possivel preparar a versao"
    current=$(jq -er '.version' "$SDK_DIR/deno.json")
    if [[ "$current" != "$version" ]]; then
        chmod --reference="$SDK_DIR/deno.json" "$temporary"
        mv -- "$temporary" "$SDK_DIR/deno.json"
    else
        rm -f -- "$temporary"
    fi
    trap - EXIT

    "$RC_TOOL" snapshot --sdk "$SDK_DIR" --out "$out"
}

verify() {
    [[ $# == 2 && "$1" == "--rc" ]] || usage
    local rc
    rc=$(assert_rc_path "$2")
    "$RC_TOOL" revalidate-tree --rc "$rc" >/dev/null
    "$RC_TOOL" all --rc "$rc"
}

publish() {
    local rc run_id confirmation manifest report qualification version tree current_version
    local current_tag rematerialized validated_report validated_qualification jsr_metadata published_version
    local remote_output remote_latest="" remote_previous="" head_commit sha ref tag
    declare -A remote_tag_commits=()
    rc=$(argument --rc "$@") || usage
    run_id=$(argument --run-id "$@") || usage
    confirmation=$(argument --confirm "$@" || true)
    rc=$(assert_rc_path "$rc")
    manifest="$rc/manifest.json"
    report="$rc/runs/$run_id/report.json"
    qualification="$rc/runs/$run_id/qualification.json"
    [[ -f "$manifest" && ! -L "$manifest" ]] || fail "manifesto RC invalido"
    [[ -f "$report" && ! -L "$report" ]] || fail "relatorio RC ausente"
    [[ -f "$qualification" && ! -L "$qualification" ]] \
        || fail "qualificacao E2E ausente"
    version=$(jq -er '.version' "$manifest")
    tree=$(jq -er '.tree_sha256 | select(test("^[0-9a-f]{64}$"))' "$manifest")
    valid_version "$version" || fail "versao do manifesto RC invalida"
    [[ "$(basename "$rc")" == "$tree" ]] || fail "path RC diverge do tree"

    "$RC_TOOL" revalidate-tree --rc "$rc" >/dev/null
    validated_report=$("$RC_TOOL" validate-report --rc "$rc" --run-id "$run_id") \
        || fail "relatorio RC nao pode ser revalidado"
    jq -e --arg version "$version" --arg tree "$tree" --arg run "$run_id" \
        '.status == "PASS" and .advance_allowed == true and
         .run_id == $run and .candidate.package == "@virti/microapp-sdk" and
         .candidate.version == $version and .candidate.tree_sha256 == $tree' \
        <<< "$validated_report" >/dev/null \
        || fail "relatorio nao autoriza este candidato"
    validated_qualification=$(
        "$RC_TOOL" validate-qualification --rc "$rc" --run-id "$run_id"
    ) || fail "qualificacao E2E nao pode ser revalidada"
    jq -e --arg version "$version" --arg tree "$tree" --arg run "$run_id" \
        '.status == "PASS" and .publish_allowed == true and
         .deterministic_rc_status == "PASS" and .platform_e2e_status == "PASS" and
         .run_id == $run and .candidate.package == "@virti/microapp-sdk" and
         .candidate.version == $version and .candidate.tree_sha256 == $tree' \
        <<< "$validated_qualification" >/dev/null \
        || fail "qualificacao E2E nao autoriza este candidato"

    current_version=$(jq -er '.version' "$SDK_DIR/deno.json")
    [[ "$current_version" == "$version" ]] \
        || fail "versao atual diverge do RC: $current_version != $version"
    [[ -z "$(git -C "$SDK_DIR" status --porcelain=v1 --untracked-files=all)" ]] \
        || fail "worktree da SDK deve estar limpo para publicar"
    current_tag=$(git -C "$SDK_DIR" describe --exact-match --tags HEAD 2>/dev/null) \
        || fail "HEAD atual nao possui tag exata"
    [[ "$current_tag" == "$version" ]] \
        || fail "tag atual diverge da versao: $current_tag != $version"

    rematerialized=$("$RC_TOOL" snapshot --sdk "$SDK_DIR" \
        --out /tmp/sdk-rc/publish-revalidation)
    [[ "$(basename "$rematerialized")" == "$tree" ]] \
        || fail "arvore atual diverge do candidato preparado"
    "$RC_TOOL" revalidate-tree --rc "$rc" >/dev/null

    if [[ "${SDK_RELEASE_CONFIRM_PUBLISH:-}" != "$version" && \
          "$confirmation" != "$version" ]]; then
        fail "publicacao exige --confirm $version ou SDK_RELEASE_CONFIRM_PUBLISH=$version"
    fi

    jsr_metadata=$(curl --proto '=https' --tlsv1.2 --fail --silent --show-error \
        "https://jsr.io/@virti/microapp-sdk/meta.json") \
        || fail "nao foi possivel consultar a ultima versao publicada no JSR"
    published_version=$(jq -er '.latest | select(type == "string")' \
        <<< "$jsr_metadata") \
        || fail "resposta do JSR nao informa a ultima versao publicada"
    valid_version "$published_version" \
        || fail "ultima versao publicada no JSR e invalida"
    semver_greater "$version" "$published_version" \
        || fail "versao candidata deve ser posterior ao JSR: $version <= $published_version"

    remote_output=$(git -C "$SDK_DIR" ls-remote --tags origin) \
        || fail "nao foi possivel consultar as tags remotas"
    [[ -n "$remote_output" ]] || fail "consulta de tags remotas retornou vazia"
    while read -r sha ref; do
        [[ "$sha" =~ ^[0-9a-f]{40,64}$ && "$ref" == refs/tags/* ]] || \
            fail "resposta de tags remotas invalida"
        tag=${ref#refs/tags/}
        tag=${tag%\^\{\}}
        valid_version "$tag" || continue
        remote_tag_commits[$tag]=$sha
        if [[ -z "$remote_latest" ]] || semver_greater "$tag" "$remote_latest"; then
            remote_latest=$tag
        fi
        if [[ "$tag" != "$version" ]] && \
           { [[ -z "$remote_previous" ]] || semver_greater "$tag" "$remote_previous"; }
        then
            remote_previous=$tag
        fi
    done <<< "$remote_output"
    [[ "$remote_latest" == "$version" ]] \
        || fail "ultima tag remota diverge da candidata: ${remote_latest:-ausente} != $version"
    [[ -n "${remote_tag_commits[$published_version]-}" ]] \
        || fail "ultima versao publicada no JSR nao possui tag remota correspondente"
    [[ "$remote_previous" == "$published_version" ]] \
        || fail "ultima versao publicada diverge da tag remota anterior: $published_version != ${remote_previous:-ausente}"
    head_commit=$(git -C "$SDK_DIR" rev-parse --verify HEAD^{commit}) \
        || fail "nao foi possivel resolver o commit candidato"
    [[ "${remote_tag_commits[$version]-}" == "$head_commit" ]] \
        || fail "tag remota candidata nao aponta para o HEAD atual"

    (cd -- "$rc/package" && command deno publish)
}

command_name=${1:-}
shift || true
case "$command_name" in
    prepare) prepare "$@" ;;
    verify) verify "$@" ;;
    publish) publish "$@" ;;
    *) usage ;;
esac
